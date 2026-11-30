import type { DatabaseSync } from 'node:sqlite';
import type {
  NegotiationCounteroffer,
  NegotiationCounterofferStatus,
  PickupOrDelivery,
  SaleRecord,
} from '../../../shared/types.ts';
import { getListingById } from './listings.ts';
import { getOfferById } from './offers.ts';
import { acceptOfferAndCreateSale } from './sales.ts';
import { createNotification } from './notifications.ts';
import { recordAuditLog } from './audit.ts';

interface RawCounterofferRow {
  id: number;
  offer_id: number;
  listing_id: number;
  farmer_id: number;
  farmer_name: string;
  buyer_id: number;
  buyer_name: string;
  buyer_business_name: string | null;
  crop_name: string;
  listing_location: string;
  original_price_per_quintal: number;
  original_quantity_kg: number;
  proposed_price_per_quintal: number;
  proposed_quantity_kg: number;
  pickup_or_delivery: PickupOrDelivery;
  message: string;
  ai_suggested_price: number | null;
  ai_rationale: string | null;
  status: NegotiationCounterofferStatus;
  buyer_response_price: number | null;
  buyer_response_quantity_kg: number | null;
  buyer_response_note: string | null;
  created_at: string;
  updated_at: string;
  responded_at: string | null;
}

const COUNTEROFFER_SELECT = `
  SELECT
    c.id,
    c.offer_id,
    c.listing_id,
    c.farmer_id,
    fu.full_name AS farmer_name,
    c.buyer_id,
    bu.full_name AS buyer_name,
    bp.business_name AS buyer_business_name,
    l.crop_name,
    l.location AS listing_location,
    o.offered_price_per_quintal AS original_price_per_quintal,
    o.quantity_kg AS original_quantity_kg,
    c.proposed_price_per_quintal,
    c.proposed_quantity_kg,
    c.pickup_or_delivery,
    c.message,
    c.ai_suggested_price,
    c.ai_rationale,
    c.status,
    c.buyer_response_price,
    c.buyer_response_quantity_kg,
    c.buyer_response_note,
    c.created_at,
    c.updated_at,
    c.responded_at
  FROM negotiation_counteroffers c
  JOIN buyer_offers o ON o.id = c.offer_id
  JOIN crop_listings l ON l.id = c.listing_id
  JOIN users fu ON fu.id = c.farmer_id
  JOIN users bu ON bu.id = c.buyer_id
  LEFT JOIN buyer_profiles bp ON bp.user_id = c.buyer_id
`;

const VALID_DELIVERY: PickupOrDelivery[] = [
  'farm_pickup',
  'market_delivery',
  'shared_transport',
];

function mapCounteroffer(row: RawCounterofferRow): NegotiationCounteroffer {
  return {
    id: Number(row.id),
    offerId: Number(row.offer_id),
    listingId: Number(row.listing_id),
    farmerId: Number(row.farmer_id),
    farmerName: String(row.farmer_name),
    buyerId: Number(row.buyer_id),
    buyerName: String(row.buyer_name),
    buyerBusinessName: String(row.buyer_business_name || row.buyer_name),
    cropName: String(row.crop_name),
    listingLocation: String(row.listing_location),
    originalPricePerQuintal: Number(row.original_price_per_quintal),
    originalQuantityKg: Number(row.original_quantity_kg),
    proposedPricePerQuintal: Number(row.proposed_price_per_quintal),
    proposedQuantityKg: Number(row.proposed_quantity_kg),
    pickupOrDelivery: row.pickup_or_delivery,
    message: String(row.message),
    aiSuggestedPricePerQuintal:
      row.ai_suggested_price !== null && row.ai_suggested_price !== undefined
        ? Number(row.ai_suggested_price)
        : null,
    aiRationale: row.ai_rationale ? String(row.ai_rationale) : null,
    status: row.status,
    buyerResponsePricePerQuintal:
      row.buyer_response_price !== null && row.buyer_response_price !== undefined
        ? Number(row.buyer_response_price)
        : null,
    buyerResponseQuantityKg:
      row.buyer_response_quantity_kg !== null && row.buyer_response_quantity_kg !== undefined
        ? Number(row.buyer_response_quantity_kg)
        : null,
    buyerResponseNote: row.buyer_response_note ? String(row.buyer_response_note) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    respondedAt: row.responded_at ? String(row.responded_at) : null,
  };
}

export function getCounterofferById(
  db: DatabaseSync,
  counterofferId: number
): NegotiationCounteroffer | null {
  const row = db
    .prepare(`${COUNTEROFFER_SELECT} WHERE c.id = ? LIMIT 1`)
    .get(counterofferId) as unknown as RawCounterofferRow | undefined;
  return row ? mapCounteroffer(row) : null;
}

export function listCounteroffersForFarmer(
  db: DatabaseSync,
  farmerId: number
): NegotiationCounteroffer[] {
  const rows = db
    .prepare(`${COUNTEROFFER_SELECT} WHERE c.farmer_id = ? ORDER BY c.updated_at DESC, c.id DESC`)
    .all(farmerId) as unknown as RawCounterofferRow[];
  return rows.map(mapCounteroffer);
}

export function listCounteroffersForBuyer(
  db: DatabaseSync,
  buyerId: number
): NegotiationCounteroffer[] {
  // Buyers only see sent/resolved counteroffers — never farmer drafts!
  const rows = db
    .prepare(
      `${COUNTEROFFER_SELECT} WHERE c.buyer_id = ? AND c.status != 'draft' ORDER BY c.updated_at DESC, c.id DESC`
    )
    .all(buyerId) as unknown as RawCounterofferRow[];
  return rows.map(mapCounteroffer);
}

export function listCounteroffersForListing(
  db: DatabaseSync,
  listingId: number
): NegotiationCounteroffer[] {
  const rows = db
    .prepare(`${COUNTEROFFER_SELECT} WHERE c.listing_id = ? ORDER BY c.created_at DESC, c.id DESC`)
    .all(listingId) as unknown as RawCounterofferRow[];
  return rows.map(mapCounteroffer);
}

/**
 * Farmer creates a counteroffer draft or explicitly sends an approved counteroffer.
 * Enforces farmerApproved=true whenever sendImmediately=true so AI can never auto-send.
 */
export function createFarmerCounteroffer(
  db: DatabaseSync,
  farmerId: number,
  input: {
    offerId: number;
    proposedPricePerQuintal: number;
    proposedQuantityKg: number;
    pickupOrDelivery: PickupOrDelivery;
    message?: string;
    aiSuggestedPricePerQuintal?: number | null;
    aiRationale?: string | null;
    sendImmediately?: boolean;
    farmerApproved?: boolean;
  }
): NegotiationCounteroffer {
  const offer = getOfferById(db, input.offerId);
  if (!offer) throw new Error('Buyer offer not found.');

  const listing = getListingById(db, offer.listingId);
  if (!listing || listing.farmerId !== farmerId) {
    throw new Error('You can only negotiate offers on your own crop listings.');
  }
  if (listing.status !== 'open' || offer.status !== 'pending') {
    throw new Error('Counteroffers can only be created for open listings with pending buyer offers.');
  }

  const price = Number(input.proposedPricePerQuintal);
  const qty = Number(input.proposedQuantityKg);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error('Proposed price per quintal must be greater than zero.');
  }
  if (!Number.isFinite(qty) || qty <= 0 || qty > listing.quantityKg) {
    throw new Error(`Proposed quantity must be between 1 kg and ${listing.quantityKg} kg.`);
  }
  if (!VALID_DELIVERY.includes(input.pickupOrDelivery)) {
    throw new Error('Please choose a valid pickup or delivery condition.');
  }

  const sendNow = Boolean(input.sendImmediately);
  if (sendNow && !input.farmerApproved) {
    throw new Error('Explicit farmer approval is required before sending a counteroffer.');
  }

  const status: NegotiationCounterofferStatus = sendNow ? 'sent' : 'draft';
  const cleanedMessage = (input.message ?? '').trim().slice(0, 600);

  db.exec('BEGIN');
  let counterId = 0;
  try {
    const res = db
      .prepare(
        `
        INSERT INTO negotiation_counteroffers (
          offer_id, listing_id, farmer_id, buyer_id,
          proposed_price_per_quintal, proposed_quantity_kg, pickup_or_delivery,
          message, ai_suggested_price, ai_rationale, status
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        offer.id,
        listing.id,
        farmerId,
        offer.buyerId,
        Math.round(price * 100) / 100,
        qty,
        input.pickupOrDelivery,
        cleanedMessage,
        input.aiSuggestedPricePerQuintal ?? null,
        input.aiRationale ? String(input.aiRationale).slice(0, 1000) : null,
        status
      );

    counterId = Number(res.lastInsertRowid);

    if (sendNow) {
      db.prepare(
        `UPDATE buyer_offers SET buyer_response_status = 'counter_pending', updated_at = datetime('now') WHERE id = ?`
      ).run(offer.id);

      createNotification(db, {
        userId: offer.buyerId,
        type: 'counteroffer_received',
        title: `Counteroffer Received — ${listing.cropName}`,
        message: `${listing.farmerName} sent a counteroffer of ₹${price.toLocaleString('en-IN')}/quintal for ${qty} kg of ${listing.cropName}.`,
        relatedEntityType: 'counteroffer',
        relatedEntityId: counterId,
      });
    }

    recordAuditLog(db, {
      actorUserId: farmerId,
      actorRole: 'farmer',
      action: sendNow ? 'counteroffer_sent' : 'counteroffer_drafted',
      entityType: 'counteroffer',
      entityId: counterId,
      details: {
        offerId: offer.id,
        proposedPricePerQuintal: price,
        proposedQuantityKg: qty,
        pickupOrDelivery: input.pickupOrDelivery,
      },
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getCounterofferById(db, counterId)!;
}

export function updateCounterofferDraft(
  db: DatabaseSync,
  farmerId: number,
  counterofferId: number,
  input: {
    proposedPricePerQuintal: number;
    proposedQuantityKg: number;
    pickupOrDelivery: PickupOrDelivery;
    message?: string;
  }
): NegotiationCounteroffer {
  const existing = getCounterofferById(db, counterofferId);
  if (!existing) throw new Error('Counteroffer not found.');
  if (existing.farmerId !== farmerId) {
    throw new Error('You can only edit your own counteroffers.');
  }
  if (existing.status !== 'draft') {
    throw new Error('Only draft counteroffers can be edited before sending.');
  }

  const listing = getListingById(db, existing.listingId);
  if (!listing || listing.status !== 'open') {
    throw new Error('This crop listing is no longer open.');
  }

  const price = Number(input.proposedPricePerQuintal);
  const qty = Number(input.proposedQuantityKg);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error('Proposed price per quintal must be greater than zero.');
  }
  if (!Number.isFinite(qty) || qty <= 0 || qty > listing.quantityKg) {
    throw new Error(`Proposed quantity must be between 1 kg and ${listing.quantityKg} kg.`);
  }
  if (!VALID_DELIVERY.includes(input.pickupOrDelivery)) {
    throw new Error('Please choose a valid pickup or delivery condition.');
  }

  db.prepare(
    `
    UPDATE negotiation_counteroffers
    SET proposed_price_per_quintal = ?,
        proposed_quantity_kg = ?,
        pickup_or_delivery = ?,
        message = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `
  ).run(
    Math.round(price * 100) / 100,
    qty,
    input.pickupOrDelivery,
    (input.message ?? '').trim().slice(0, 600),
    counterofferId
  );

  return getCounterofferById(db, counterofferId)!;
}

export function sendDraftCounteroffer(
  db: DatabaseSync,
  farmerId: number,
  counterofferId: number,
  farmerApproved: boolean
): NegotiationCounteroffer {
  if (!farmerApproved) {
    throw new Error('Explicit farmer approval is required before sending a counteroffer.');
  }
  const existing = getCounterofferById(db, counterofferId);
  if (!existing) throw new Error('Counteroffer not found.');
  if (existing.farmerId !== farmerId) {
    throw new Error('You can only send your own counteroffers.');
  }
  if (existing.status !== 'draft') {
    throw new Error('Only draft counteroffers can be sent.');
  }

  const offer = getOfferById(db, existing.offerId);
  if (!offer || offer.status !== 'pending') {
    throw new Error('The underlying buyer offer is no longer pending.');
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE negotiation_counteroffers SET status = 'sent', updated_at = datetime('now') WHERE id = ?`
    ).run(counterofferId);
    db.prepare(
      `UPDATE buyer_offers SET buyer_response_status = 'counter_pending', updated_at = datetime('now') WHERE id = ?`
    ).run(existing.offerId);

    createNotification(db, {
      userId: existing.buyerId,
      type: 'counteroffer_received',
      title: `Counteroffer Received — ${existing.cropName}`,
      message: `${existing.farmerName} sent a counteroffer of ₹${existing.proposedPricePerQuintal.toLocaleString('en-IN')}/quintal for ${existing.proposedQuantityKg} kg of ${existing.cropName}.`,
      relatedEntityType: 'counteroffer',
      relatedEntityId: counterofferId,
    });

    recordAuditLog(db, {
      actorUserId: farmerId,
      actorRole: 'farmer',
      action: 'counteroffer_sent',
      entityType: 'counteroffer',
      entityId: counterofferId,
      details: {
        offerId: existing.offerId,
        proposedPricePerQuintal: existing.proposedPricePerQuintal,
      },
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getCounterofferById(db, counterofferId)!;
}

export function cancelFarmerCounteroffer(
  db: DatabaseSync,
  farmerId: number,
  counterofferId: number
): NegotiationCounteroffer {
  const existing = getCounterofferById(db, counterofferId);
  if (!existing) throw new Error('Counteroffer not found.');
  if (existing.farmerId !== farmerId) {
    throw new Error('You can only cancel your own counteroffers.');
  }
  if (existing.status !== 'draft' && existing.status !== 'sent') {
    throw new Error('This counteroffer can no longer be cancelled.');
  }

  db.prepare(
    `UPDATE negotiation_counteroffers SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?`
  ).run(counterofferId);

  recordAuditLog(db, {
    actorUserId: farmerId,
    actorRole: 'farmer',
    action: 'counteroffer_cancelled',
    entityType: 'counteroffer',
    entityId: counterofferId,
  });

  return getCounterofferById(db, counterofferId)!;
}

/**
 * Buyer responds to a sent farmer counteroffer:
 * - 'accept': updates offer to agreed counteroffer terms and atomically creates the finalized Sale.
 * - 'reject': declines counteroffer and notifies farmer.
 * - 'revise': submits a revised price/quantity back to the farmer for review.
 */
export function respondToFarmerCounteroffer(
  db: DatabaseSync,
  buyerId: number,
  counterofferId: number,
  input: {
    action: 'accept' | 'reject' | 'revise';
    revisedPricePerQuintal?: number;
    revisedQuantityKg?: number;
    pickupOrDelivery?: PickupOrDelivery;
    note?: string;
  }
): { counteroffer: NegotiationCounteroffer; sale: SaleRecord | null } {
  const existing = getCounterofferById(db, counterofferId);
  if (!existing) throw new Error('Counteroffer not found.');
  if (existing.buyerId !== buyerId) {
    throw new Error('You can only respond to counteroffers addressed to you.');
  }
  if (existing.status !== 'sent') {
    throw new Error('This counteroffer has already been responded to or closed.');
  }

  const offer = getOfferById(db, existing.offerId);
  const listing = getListingById(db, existing.listingId);
  if (!offer || !listing || listing.status !== 'open' || offer.status !== 'pending') {
    throw new Error('The underlying crop listing or offer is no longer open.');
  }

  const note = (input.note ?? '').trim().slice(0, 500);

  if (input.action === 'accept') {
    // Update the underlying offer to the farmer's agreed counteroffer terms, then finalize the sale!
    db.exec('BEGIN');
    try {
      db.prepare(
        `
        UPDATE buyer_offers
        SET offered_price_per_quintal = ?,
            quantity_kg = ?,
            pickup_or_delivery = ?,
            buyer_response_status = 'counter_accepted',
            updated_at = datetime('now')
        WHERE id = ?
      `
      ).run(
        existing.proposedPricePerQuintal,
        existing.proposedQuantityKg,
        existing.pickupOrDelivery,
        existing.offerId
      );

      db.prepare(
        `
        UPDATE negotiation_counteroffers
        SET status = 'buyer_accepted',
            buyer_response_price = ?,
            buyer_response_quantity_kg = ?,
            buyer_response_note = ?,
            responded_at = datetime('now'),
            updated_at = datetime('now')
        WHERE id = ?
      `
      ).run(
        existing.proposedPricePerQuintal,
        existing.proposedQuantityKg,
        note || 'Accepted farmer counteroffer.',
        counterofferId
      );

      recordAuditLog(db, {
        actorUserId: buyerId,
        actorRole: 'buyer',
        action: 'counteroffer_accepted',
        entityType: 'counteroffer',
        entityId: counterofferId,
        details: {
          agreedPricePerQuintal: existing.proposedPricePerQuintal,
          agreedQuantityKg: existing.proposedQuantityKg,
        },
      });

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    // Finalize the sale atomically using the farmer's already-approved counteroffer terms
    const sale = acceptOfferAndCreateSale(db, existing.farmerId, existing.offerId);
    return { counteroffer: getCounterofferById(db, counterofferId)!, sale };
  }

  if (input.action === 'reject') {
    db.exec('BEGIN');
    try {
      db.prepare(
        `
        UPDATE negotiation_counteroffers
        SET status = 'buyer_rejected',
            buyer_response_note = ?,
            responded_at = datetime('now'),
            updated_at = datetime('now')
        WHERE id = ?
      `
      ).run(note || 'Buyer declined the counteroffer.', counterofferId);

      db.prepare(
        `UPDATE buyer_offers SET buyer_response_status = 'counter_rejected', updated_at = datetime('now') WHERE id = ?`
      ).run(existing.offerId);

      createNotification(db, {
        userId: existing.farmerId,
        type: 'counteroffer_rejected',
        title: `Buyer Declined Counteroffer — ${existing.cropName}`,
        message: `${existing.buyerBusinessName} declined your counteroffer of ₹${existing.proposedPricePerQuintal.toLocaleString('en-IN')}/quintal.${note ? ` Note: ${note}` : ''}`,
        relatedEntityType: 'counteroffer',
        relatedEntityId: counterofferId,
      });

      recordAuditLog(db, {
        actorUserId: buyerId,
        actorRole: 'buyer',
        action: 'counteroffer_rejected',
        entityType: 'counteroffer',
        entityId: counterofferId,
        details: { note },
      });

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return { counteroffer: getCounterofferById(db, counterofferId)!, sale: null };
  }

  // 'revise' — buyer sends a revised price/quantity back for farmer approval
  const revisedPrice = Number(input.revisedPricePerQuintal);
  const revisedQty = Number(input.revisedQuantityKg ?? existing.proposedQuantityKg);
  const revisedDelivery = input.pickupOrDelivery ?? existing.pickupOrDelivery;

  if (!Number.isFinite(revisedPrice) || revisedPrice <= 0) {
    throw new Error('Revised price per quintal must be greater than zero.');
  }
  if (!Number.isFinite(revisedQty) || revisedQty <= 0 || revisedQty > listing.quantityKg) {
    throw new Error(`Revised quantity must be between 1 kg and ${listing.quantityKg} kg.`);
  }
  if (!VALID_DELIVERY.includes(revisedDelivery)) {
    throw new Error('Invalid pickup or delivery condition.');
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `
      UPDATE buyer_offers
      SET offered_price_per_quintal = ?,
          quantity_kg = ?,
          pickup_or_delivery = ?,
          buyer_response_status = 'revised',
          updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(Math.round(revisedPrice * 100) / 100, revisedQty, revisedDelivery, existing.offerId);

    db.prepare(
      `
      UPDATE negotiation_counteroffers
      SET status = 'buyer_countered',
          buyer_response_price = ?,
          buyer_response_quantity_kg = ?,
          buyer_response_note = ?,
          responded_at = datetime('now'),
          updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(
      Math.round(revisedPrice * 100) / 100,
      revisedQty,
      note || 'Submitted revised buyer offer.',
      counterofferId
    );

    createNotification(db, {
      userId: existing.farmerId,
      type: 'counteroffer_revised',
      title: `Revised Buyer Offer — ${existing.cropName}`,
      message: `${existing.buyerBusinessName} responded with a revised offer of ₹${revisedPrice.toLocaleString('en-IN')}/quintal for ${revisedQty} kg.`,
      relatedEntityType: 'counteroffer',
      relatedEntityId: counterofferId,
    });

    recordAuditLog(db, {
      actorUserId: buyerId,
      actorRole: 'buyer',
      action: 'counteroffer_buyer_revised',
      entityType: 'counteroffer',
      entityId: counterofferId,
      details: { revisedPrice, revisedQty, revisedDelivery, note },
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { counteroffer: getCounterofferById(db, counterofferId)!, sale: null };
}
