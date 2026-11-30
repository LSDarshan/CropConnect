import type { DatabaseSync } from 'node:sqlite';
import type { CropImage, CropListing, CropListingStatus } from '../../../shared/types.ts';
import { matchCommoditiesFromQuery } from '../../../shared/cropNames.ts';
import { awardRewardPoints } from './rewards.ts';
import { createNotification } from './notifications.ts';

interface RawListingRow {
  id: number;
  farmer_id: number;
  farmer_name: string;
  farmer_village: string | null;
  farmer_district: string | null;
  crop_name: string;
  commodity_match: string | null;
  quantity_kg: number;
  quantity_display: string;
  location: string;
  expected_price_per_quintal: number;
  description: string;
  status: CropListingStatus;
  created_at: string;
  updated_at: string;
  offer_count: number;
  highest_offer_price: number | null;
}

interface RawImageRow {
  id: number;
  listing_id: number;
  file_path: string;
  mime_type: string;
  file_size_bytes: number;
  is_primary: number;
}

function attachImages(db: DatabaseSync, rows: RawListingRow[]): CropListing[] {
  if (rows.length === 0) return [];

  const imagesByListing = new Map<number, CropImage[]>();
  const placeholders = rows.map(() => '?').join(',');
  const ids = rows.map((r) => Number(r.id));

  const imgRows = db
    .prepare(
      `
      SELECT id, listing_id, file_path, mime_type, file_size_bytes, is_primary
      FROM crop_images
      WHERE listing_id IN (${placeholders})
      ORDER BY is_primary DESC, id ASC
    `
    )
    .all(...ids) as unknown as RawImageRow[];

  for (const img of imgRows) {
    const lid = Number(img.listing_id);
    const list = imagesByListing.get(lid) ?? [];
    list.push({
      id: Number(img.id),
      listingId: lid,
      filePath: String(img.file_path),
      mimeType: String(img.mime_type),
      fileSizeBytes: Number(img.file_size_bytes),
      isPrimary: Number(img.is_primary) === 1,
    });
    imagesByListing.set(lid, list);
  }

  return rows.map((r) => ({
    id: Number(r.id),
    farmerId: Number(r.farmer_id),
    farmerName: String(r.farmer_name),
    farmerVillage: String(r.farmer_village ?? ''),
    farmerDistrict: String(r.farmer_district ?? ''),
    cropName: String(r.crop_name),
    commodityMatch: r.commodity_match ? String(r.commodity_match) : null,
    quantityKg: Number(r.quantity_kg),
    quantityDisplay: String(r.quantity_display),
    location: String(r.location),
    expectedPricePerQuintal: Number(r.expected_price_per_quintal),
    description: String(r.description),
    status: r.status,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    images: imagesByListing.get(Number(r.id)) ?? [],
    offerCount: Number(r.offer_count ?? 0),
    highestOfferPrice:
      r.highest_offer_price === null || r.highest_offer_price === undefined
        ? null
        : Number(r.highest_offer_price),
  }));
}

const BASE_LISTING_SELECT = `
  SELECT
    l.id,
    l.farmer_id,
    u.full_name AS farmer_name,
    fp.village AS farmer_village,
    fp.district AS farmer_district,
    l.crop_name,
    l.commodity_match,
    l.quantity_kg,
    l.quantity_display,
    l.location,
    l.expected_price_per_quintal,
    l.description,
    l.status,
    l.created_at,
    l.updated_at,
    (SELECT COUNT(*) FROM buyer_offers o WHERE o.listing_id = l.id AND o.status = 'pending') AS offer_count,
    (SELECT MAX(o.offered_price_per_quintal) FROM buyer_offers o WHERE o.listing_id = l.id AND o.status IN ('pending', 'accepted')) AS highest_offer_price
  FROM crop_listings l
  JOIN users u ON u.id = l.farmer_id
  LEFT JOIN farmer_profiles fp ON fp.user_id = l.farmer_id
`;

export function createCropListing(
  db: DatabaseSync,
  input: {
    farmerId: number;
    cropName: string;
    quantityKg: number;
    quantityDisplay?: string;
    location: string;
    expectedPricePerQuintal: number;
    description?: string;
    image?: { filePath: string; mimeType: string; fileSizeBytes: number } | null;
  }
): CropListing {
  const cropName = input.cropName.trim();
  const location = input.location.trim();
  const quantityKg = Number(input.quantityKg);
  const expectedPrice = Number(input.expectedPricePerQuintal);

  if (!cropName) throw new Error('Crop name is required.');
  if (!location) throw new Error('Village or district location is required.');
  if (!Number.isFinite(quantityKg) || quantityKg <= 0) {
    throw new Error('Quantity must be greater than zero.');
  }
  if (!Number.isFinite(expectedPrice) || expectedPrice <= 0) {
    throw new Error('Expected price per quintal must be greater than zero.');
  }

  const matched = matchCommoditiesFromQuery(cropName);
  const commodityMatch = matched[0] ?? null;
  const quantityDisplay =
    input.quantityDisplay?.trim() ||
    (quantityKg >= 100
      ? `${quantityKg} kg (${(quantityKg / 100).toFixed(quantityKg % 100 === 0 ? 0 : 1)} quintals)`
      : `${quantityKg} kg`);

  db.exec('BEGIN');
  let listingId = 0;
  try {
    const res = db
      .prepare(
        `
        INSERT INTO crop_listings (
          farmer_id, crop_name, commodity_match, quantity_kg, quantity_display,
          location, expected_price_per_quintal, description, status
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')
      `
      )
      .run(
        input.farmerId,
        cropName,
        commodityMatch,
        quantityKg,
        quantityDisplay,
        location,
        expectedPrice,
        (input.description ?? '').trim()
      );

    listingId = Number(res.lastInsertRowid);

    if (input.image) {
      db.prepare(
        `
        INSERT INTO crop_images (listing_id, file_path, mime_type, file_size_bytes, is_primary)
        VALUES (?, ?, ?, ?, 1)
      `
      ).run(listingId, input.image.filePath, input.image.mimeType, input.image.fileSizeBytes);
    }

    awardRewardPoints(db, {
      userId: input.farmerId,
      actionType: 'crop_listing',
      referenceId: listingId,
      description: `Listed ${quantityDisplay} of ${cropName}`,
    });

    createNotification(db, {
      userId: input.farmerId,
      type: 'listing_published',
      title: `${cropName} listed in marketplace`,
      message: `Your listing for ${quantityDisplay} of ${cropName} at ₹${expectedPrice}/quintal is live (+30 reward points).`,
      relatedEntityType: 'listing',
      relatedEntityId: listingId,
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getListingById(db, listingId)!;
}

export function getListingById(db: DatabaseSync, listingId: number): CropListing | null {
  const row = db
    .prepare(`${BASE_LISTING_SELECT} WHERE l.id = ? LIMIT 1`)
    .get(listingId) as unknown as RawListingRow | undefined;
  if (!row) return null;
  return attachImages(db, [row])[0] ?? null;
}

export function listFarmerListings(db: DatabaseSync, farmerId: number): CropListing[] {
  const rows = db
    .prepare(
      `
      ${BASE_LISTING_SELECT}
      WHERE l.farmer_id = ?
      ORDER BY l.created_at DESC, l.id DESC
    `
    )
    .all(farmerId) as unknown as RawListingRow[];
  return attachImages(db, rows);
}

export function listMarketplaceListings(
  db: DatabaseSync,
  filters: {
    query?: string;
    location?: string;
    minQuantityKg?: number;
    includeAllStatuses?: boolean;
  } = {}
): CropListing[] {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (!filters.includeAllStatuses) {
    conditions.push(`l.status = 'open'`);
  }

  if (filters.query && filters.query.trim() !== '') {
    const q = filters.query.trim();
    const matchedCommodities = matchCommoditiesFromQuery(q);
    const likePattern = `%${q.toLowerCase()}%`;
    if (matchedCommodities.length > 0) {
      const ph = matchedCommodities.map(() => '?').join(',');
      conditions.push(
        `(LOWER(l.crop_name) LIKE ? OR LOWER(COALESCE(l.commodity_match, '')) LIKE ? OR l.commodity_match IN (${ph}))`
      );
      params.push(likePattern, likePattern, ...matchedCommodities);
    } else {
      conditions.push(`(LOWER(l.crop_name) LIKE ? OR LOWER(COALESCE(l.commodity_match, '')) LIKE ?)`);
      params.push(likePattern, likePattern);
    }
  }

  if (filters.location && filters.location.trim() !== '') {
    conditions.push(`LOWER(l.location) LIKE ?`);
    params.push(`%${filters.location.trim().toLowerCase()}%`);
  }

  if (
    filters.minQuantityKg !== undefined &&
    Number.isFinite(filters.minQuantityKg) &&
    filters.minQuantityKg > 0
  ) {
    conditions.push(`l.quantity_kg >= ?`);
    params.push(filters.minQuantityKg);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `
      ${BASE_LISTING_SELECT}
      ${whereClause}
      ORDER BY l.created_at DESC, l.id DESC
    `
    )
    .all(...params) as unknown as RawListingRow[];

  return attachImages(db, rows);
}

export function cancelFarmerListing(
  db: DatabaseSync,
  farmerId: number,
  listingId: number
): CropListing {
  const listing = getListingById(db, listingId);
  if (!listing) throw new Error('Listing not found.');
  if (listing.farmerId !== farmerId) throw new Error('You can only modify your own listings.');
  if (listing.status !== 'open') {
    throw new Error('Only open listings can be cancelled.');
  }

  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE crop_listings SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?`).run(
      listingId
    );
    db.prepare(
      `UPDATE buyer_offers SET status = 'rejected', updated_at = datetime('now') WHERE listing_id = ? AND status = 'pending'`
    ).run(listingId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getListingById(db, listingId)!;
}
