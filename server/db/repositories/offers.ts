import type { DatabaseSync } from 'node:sqlite';
import type {
  BuyerOffer,
  BuyerOfferStatus,
  BuyerResponseStatus,
  CropListingStatus,
  PickupOrDelivery,
} from '../../../shared/types.ts';
import { createNotification } from './notifications.ts';
import { getListingById } from './listings.ts';

interface RawOfferRow {
  id: number;
  listing_id: number;
  buyer_id: number;
  buyer_name: string;
  buyer_business_name: string | null;
  buyer_business_type: string | null;
  buyer_city: string | null;
  offered_price_per_quintal: number;
  quantity_kg: number;
  pickup_or_delivery: PickupOrDelivery;
  delivery_notes: string;
  additional_charges_inr: number | null;
  valid_until: string | null;
  buyer_response_status: BuyerResponseStatus | null;
  status: BuyerOfferStatus;
  created_at: string;
  updated_at: string;
  listing_crop_name?: string;
  listing_location?: string;
  listing_quantity_kg?: number;
  listing_expected_price?: number;
  listing_status?: CropListingStatus;
  farmer_name?: string;
}

function mapOffer(row: RawOfferRow): BuyerOffer {
  return {
    id: Number(row.id),
    listingId: Number(row.listing_id),
    buyerId: Number(row.buyer_id),
    buyerName: String(row.buyer_name),
    buyerBusinessName: String(row.buyer_business_name || row.buyer_name),
    buyerBusinessType: String(row.buyer_business_type || 'Buyer'),
    buyerCity: String(row.buyer_city || ''),
    offeredPricePerQuintal: Number(row.offered_price_per_quintal),
    quantityKg: Number(row.quantity_kg),
    pickupOrDelivery: row.pickup_or_delivery,
    deliveryNotes: String(row.delivery_notes),
    additionalChargesInr:
      row.additional_charges_inr !== null && row.additional_charges_inr !== undefined
        ? Number(row.additional_charges_inr)
        : null,
    validUntil: row.valid_until ? String(row.valid_until) : null,
    buyerResponseStatus: row.buyer_response_status || 'submitted',
    status: row.status,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    listingCropName: row.listing_crop_name ? String(row.listing_crop_name) : undefined,
    listingLocation: row.listing_location ? String(row.listing_location) : undefined,
    listingQuantityKg:
      row.listing_quantity_kg !== undefined ? Number(row.listing_quantity_kg) : undefined,
    listingExpectedPrice:
      row.listing_expected_price !== undefined ? Number(row.listing_expected_price) : undefined,
    listingStatus: row.listing_status,
    farmerName: row.farmer_name ? String(row.farmer_name) : undefined,
  };
}

const OFFER_SELECT = `
  SELECT
    o.id,
    o.listing_id,
    o.buyer_id,
    bu.full_name AS buyer_name,
    bp.business_name AS buyer_business_name,
    bp.business_type AS buyer_business_type,
    bp.city AS buyer_city,
    o.offered_price_per_quintal,
    o.quantity_kg,
    o.pickup_or_delivery,
    o.delivery_notes,
    o.additional_charges_inr,
    o.valid_until,
    o.buyer_response_status,
    o.status,
    o.created_at,
    o.updated_at,
    l.crop_name AS listing_crop_name,
    l.location AS listing_location,
    l.quantity_kg AS listing_quantity_kg,
    l.expected_price_per_quintal AS listing_expected_price,
    l.status AS listing_status,
    fu.full_name AS farmer_name
  FROM buyer_offers o
  JOIN users bu ON bu.id = o.buyer_id
  LEFT JOIN buyer_profiles bp ON bp.user_id = o.buyer_id
  JOIN crop_listings l ON l.id = o.listing_id
  JOIN users fu ON fu.id = l.farmer_id
`;

const VALID_DELIVERY: PickupOrDelivery[] = [
  'farm_pickup',
  'market_delivery',
  'shared_transport',
];

function parseOptionalCharges(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('Additional charges must be zero or a positive amount.');
  }
  return Math.round(num * 100) / 100;
}

function parseOptionalValidUntil(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    throw new Error('Offer validity date must be in YYYY-MM-DD format.');
  }
  return trimmed.slice(0, 10);
}

export function submitBuyerOffer(
  db: DatabaseSync,
  input: {
    listingId: number;
    buyerId: number;
    offeredPricePerQuintal: number;
    quantityKg: number;
    pickupOrDelivery: PickupOrDelivery;
    deliveryNotes?: string;
    additionalChargesInr?: number | null;
    validUntil?: string | null;
  }
): BuyerOffer {
  const listing = getListingById(db, input.listingId);
  if (!listing) throw new Error('Crop listing not found.');
  if (listing.status !== 'open') {
    throw new Error('This crop listing is no longer accepting new offers.');
  }

  const price = Number(input.offeredPricePerQuintal);
  const qty = Number(input.quantityKg);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error('Offered price per quintal must be greater than zero.');
  }
  if (!Number.isFinite(qty) || qty <= 0 || qty > listing.quantityKg) {
    throw new Error(`Quantity must be between 1 kg and ${listing.quantityKg} kg.`);
  }
  if (!VALID_DELIVERY.includes(input.pickupOrDelivery)) {
    throw new Error('Please choose a valid pickup or delivery condition.');
  }
  const additionalCharges = parseOptionalCharges(input.additionalChargesInr);
  const validUntil = parseOptionalValidUntil(input.validUntil);

  const res = db
    .prepare(
      `
      INSERT INTO buyer_offers (
        listing_id, buyer_id, offered_price_per_quintal, quantity_kg,
        pickup_or_delivery, delivery_notes, additional_charges_inr, valid_until,
        buyer_response_status, status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'submitted', 'pending')
    `
    )
    .run(
      input.listingId,
      input.buyerId,
      price,
      qty,
      input.pickupOrDelivery,
      (input.deliveryNotes ?? '').trim(),
      additionalCharges,
      validUntil
    );

  const offerId = Number(res.lastInsertRowid);
  const offer = getOfferById(db, offerId)!;

  createNotification(db, {
    userId: listing.farmerId,
    type: 'new_offer',
    title: `New Buyer Offer for ${listing.cropName}`,
    message: `${offer.buyerBusinessName} offered ₹${price.toLocaleString('en-IN')}/quintal for ${qty} kg of your ${listing.cropName}.`,
    relatedEntityType: 'offer',
    relatedEntityId: offerId,
  });

  return offer;
}

export function getOfferById(db: DatabaseSync, offerId: number): BuyerOffer | null {
  const row = db
    .prepare(`${OFFER_SELECT} WHERE o.id = ? LIMIT 1`)
    .get(offerId) as unknown as RawOfferRow | undefined;
  return row ? mapOffer(row) : null;
}

export function listOffersForListing(db: DatabaseSync, listingId: number): BuyerOffer[] {
  const rows = db
    .prepare(
      `
      ${OFFER_SELECT}
      WHERE o.listing_id = ?
      ORDER BY
        CASE o.status WHEN 'accepted' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,
        o.offered_price_per_quintal DESC,
        o.created_at DESC
    `
    )
    .all(listingId) as unknown as RawOfferRow[];
  return rows.map(mapOffer);
}

export function listOffersForFarmer(db: DatabaseSync, farmerId: number): BuyerOffer[] {
  const rows = db
    .prepare(
      `
      ${OFFER_SELECT}
      WHERE l.farmer_id = ?
      ORDER BY
        CASE o.status WHEN 'pending' THEN 0 WHEN 'accepted' THEN 1 ELSE 2 END,
        o.created_at DESC
    `
    )
    .all(farmerId) as unknown as RawOfferRow[];
  return rows.map(mapOffer);
}

export function listOffersForBuyer(db: DatabaseSync, buyerId: number): BuyerOffer[] {
  const rows = db
    .prepare(
      `
      ${OFFER_SELECT}
      WHERE o.buyer_id = ?
      ORDER BY o.updated_at DESC, o.id DESC
    `
    )
    .all(buyerId) as unknown as RawOfferRow[];
  return rows.map(mapOffer);
}

export function updateBuyerOffer(
  db: DatabaseSync,
  buyerId: number,
  offerId: number,
  input: {
    offeredPricePerQuintal: number;
    quantityKg: number;
    pickupOrDelivery: PickupOrDelivery;
    deliveryNotes?: string;
    additionalChargesInr?: number | null;
    validUntil?: string | null;
  }
): BuyerOffer {
  const existing = getOfferById(db, offerId);
  if (!existing) throw new Error('Buyer offer not found.');
  if (existing.buyerId !== buyerId) throw new Error('You can only edit your own offers.');
  if (existing.status !== 'pending') {
    throw new Error('Only pending offers can be updated.');
  }

  const listing = getListingById(db, existing.listingId);
  if (!listing || listing.status !== 'open') {
    throw new Error('This crop listing is no longer open.');
  }

  const price = Number(input.offeredPricePerQuintal);
  const qty = Number(input.quantityKg);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error('Offered price per quintal must be greater than zero.');
  }
  if (!Number.isFinite(qty) || qty <= 0 || qty > listing.quantityKg) {
    throw new Error(`Quantity must be between 1 kg and ${listing.quantityKg} kg.`);
  }
  if (!VALID_DELIVERY.includes(input.pickupOrDelivery)) {
    throw new Error('Please choose a valid pickup or delivery condition.');
  }

  const additionalCharges =
    input.additionalChargesInr !== undefined
      ? parseOptionalCharges(input.additionalChargesInr)
      : existing.additionalChargesInr;
  const validUntil =
    input.validUntil !== undefined
      ? parseOptionalValidUntil(input.validUntil)
      : existing.validUntil;

  db.prepare(
    `
    UPDATE buyer_offers
    SET offered_price_per_quintal = ?,
        quantity_kg = ?,
        pickup_or_delivery = ?,
        delivery_notes = ?,
        additional_charges_inr = ?,
        valid_until = ?,
        buyer_response_status = 'revised',
        updated_at = datetime('now')
    WHERE id = ?
  `
  ).run(
    price,
    qty,
    input.pickupOrDelivery,
    (input.deliveryNotes ?? '').trim(),
    additionalCharges,
    validUntil,
    offerId
  );

  const updated = getOfferById(db, offerId)!;
  createNotification(db, {
    userId: listing.farmerId,
    type: 'offer_updated',
    title: `Updated Offer for ${listing.cropName}`,
    message: `${updated.buyerBusinessName} updated their offer to ₹${price.toLocaleString('en-IN')}/quintal for ${qty} kg.`,
    relatedEntityType: 'offer',
    relatedEntityId: offerId,
  });

  return updated;
}

export function withdrawBuyerOffer(
  db: DatabaseSync,
  buyerId: number,
  offerId: number
): BuyerOffer {
  const existing = getOfferById(db, offerId);
  if (!existing) throw new Error('Buyer offer not found.');
  if (existing.buyerId !== buyerId) throw new Error('You can only withdraw your own offers.');
  if (existing.status !== 'pending') {
    throw new Error('Only pending offers can be withdrawn.');
  }

  db.prepare(
    `UPDATE buyer_offers SET status = 'withdrawn', updated_at = datetime('now') WHERE id = ?`
  ).run(offerId);

  return getOfferById(db, offerId)!;
}

export function rejectBuyerOffer(
  db: DatabaseSync,
  farmerId: number,
  offerId: number
): BuyerOffer {
  const existing = getOfferById(db, offerId);
  if (!existing) throw new Error('Buyer offer not found.');

  const listing = getListingById(db, existing.listingId);
  if (!listing || listing.farmerId !== farmerId) {
    throw new Error('You can only reject offers on your own crop listings.');
  }
  if (existing.status !== 'pending') {
    throw new Error('Only pending offers can be rejected.');
  }

  db.prepare(
    `UPDATE buyer_offers SET status = 'rejected', updated_at = datetime('now') WHERE id = ?`
  ).run(offerId);

  createNotification(db, {
    userId: existing.buyerId,
    type: 'offer_rejected',
    title: `Offer Not Selected — ${listing.cropName}`,
    message: `The farmer declined your offer of ₹${existing.offeredPricePerQuintal.toLocaleString('en-IN')}/quintal for ${listing.cropName}.`,
    relatedEntityType: 'offer',
    relatedEntityId: offerId,
  });

  return getOfferById(db, offerId)!;
}
