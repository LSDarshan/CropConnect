import type { DatabaseSync } from 'node:sqlite';
import type {
  AuthUser,
  PaymentStatus,
  PickupOrDelivery,
  SaleRecord,
  SaleStatus,
} from '../../../shared/types.ts';
import { getListingById } from './listings.ts';
import { getOfferById, listOffersForListing } from './offers.ts';
import { createNotification } from './notifications.ts';
import { awardRewardPoints } from './rewards.ts';
import { recordAuditLog } from './audit.ts';

interface RawSaleRow {
  id: number;
  transaction_code: string | null;
  listing_id: number;
  offer_id: number;
  farmer_id: number;
  farmer_name: string;
  farmer_village: string | null;
  farmer_district: string | null;
  farmer_phone: string | null;
  buyer_id: number;
  buyer_name: string;
  buyer_business_name: string | null;
  buyer_business_type: string | null;
  buyer_city: string | null;
  crop_name: string;
  location: string;
  final_price_per_quintal: number;
  quantity_kg: number;
  subtotal_inr: number | null;
  additional_charges_inr: number | null;
  total_amount_inr: number;
  pickup_or_delivery: PickupOrDelivery;
  status: SaleStatus;
  payment_status: PaymentStatus | null;
  payment_reference: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  invoice_id: number | null;
  invoice_number: string | null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function mapSale(row: RawSaleRow): SaleRecord {
  const charges = Number(row.additional_charges_inr ?? 0);
  const total = Number(row.total_amount_inr);
  const subtotal =
    row.subtotal_inr !== null && row.subtotal_inr !== undefined
      ? Number(row.subtotal_inr)
      : round2(Math.max(0, total - charges));
  const dateDigits = String(row.created_at || new Date().toISOString())
    .slice(0, 10)
    .replace(/-/g, '');

  return {
    id: Number(row.id),
    transactionCode:
      row.transaction_code || `CC-TXN-${dateDigits}-${String(row.id).padStart(4, '0')}`,
    listingId: Number(row.listing_id),
    offerId: Number(row.offer_id),
    farmerId: Number(row.farmer_id),
    farmerName: String(row.farmer_name),
    farmerVillage: row.farmer_village ? String(row.farmer_village) : '',
    farmerDistrict: row.farmer_district ? String(row.farmer_district) : '',
    farmerPhone: row.farmer_phone ? String(row.farmer_phone) : null,
    buyerId: Number(row.buyer_id),
    buyerName: String(row.buyer_name),
    buyerBusinessName: String(row.buyer_business_name || row.buyer_name),
    buyerBusinessType: row.buyer_business_type ? String(row.buyer_business_type) : '',
    buyerCity: row.buyer_city ? String(row.buyer_city) : '',
    cropName: String(row.crop_name),
    location: String(row.location),
    finalPricePerQuintal: Number(row.final_price_per_quintal),
    quantityKg: Number(row.quantity_kg),
    subtotalInr: subtotal,
    additionalChargesInr: charges,
    totalAmountInr: total,
    pickupOrDelivery: row.pickup_or_delivery,
    status: row.status,
    paymentStatus: row.payment_status || 'pending',
    paymentReference: row.payment_reference ? String(row.payment_reference) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : null,
    createdAt: String(row.created_at),
    invoiceId: row.invoice_id !== null && row.invoice_id !== undefined ? Number(row.invoice_id) : null,
    invoiceNumber: row.invoice_number ? String(row.invoice_number) : null,
  };
}

const SALE_SELECT = `
  SELECT
    s.id,
    s.transaction_code,
    s.listing_id,
    s.offer_id,
    s.farmer_id,
    fu.full_name AS farmer_name,
    fp.village AS farmer_village,
    fp.district AS farmer_district,
    fu.phone AS farmer_phone,
    s.buyer_id,
    bu.full_name AS buyer_name,
    bp.business_name AS buyer_business_name,
    bp.business_type AS buyer_business_type,
    bp.city AS buyer_city,
    l.crop_name,
    l.location,
    s.final_price_per_quintal,
    s.quantity_kg,
    s.subtotal_inr,
    s.additional_charges_inr,
    s.total_amount_inr,
    s.pickup_or_delivery,
    s.status,
    s.payment_status,
    s.payment_reference,
    s.completed_at,
    s.cancelled_at,
    s.created_at,
    inv.id AS invoice_id,
    inv.invoice_number AS invoice_number
  FROM sales s
  JOIN crop_listings l ON l.id = s.listing_id
  JOIN users fu ON fu.id = s.farmer_id
  LEFT JOIN farmer_profiles fp ON fp.user_id = s.farmer_id
  JOIN users bu ON bu.id = s.buyer_id
  LEFT JOIN buyer_profiles bp ON bp.user_id = s.buyer_id
  LEFT JOIN invoices inv ON inv.sale_id = s.id AND inv.version = 1
`;

export function getSaleById(db: DatabaseSync, saleId: number): SaleRecord | null {
  const row = db
    .prepare(`${SALE_SELECT} WHERE s.id = ? LIMIT 1`)
    .get(saleId) as unknown as RawSaleRow | undefined;
  return row ? mapSale(row) : null;
}

export function acceptOfferAndCreateSale(
  db: DatabaseSync,
  farmerId: number,
  offerId: number
): SaleRecord {
  const offer = getOfferById(db, offerId);
  if (!offer) throw new Error('Buyer offer not found.');

  const listing = getListingById(db, offer.listingId);
  if (!listing) throw new Error('Crop listing not found.');
  if (listing.farmerId !== farmerId) {
    throw new Error('Only the farmer who listed this crop can accept an offer.');
  }
  if (listing.status !== 'open') {
    throw new Error('This crop listing already has an accepted offer or is closed.');
  }
  if (offer.status !== 'pending') {
    throw new Error('Only pending buyer offers can be accepted.');
  }

  const otherPendingOffers = listOffersForListing(db, listing.id).filter(
    (o) => o.id !== offer.id && o.status === 'pending'
  );

  // Deterministic backend math: 1 quintal = 100 kg
  const subtotalInr = round2((offer.quantityKg / 100) * offer.offeredPricePerQuintal);
  const additionalChargesInr = round2(offer.additionalChargesInr ?? 0);
  const totalAmountInr = round2(subtotalInr + additionalChargesInr);

  db.exec('BEGIN');
  let saleId = 0;
  try {
    db.prepare(
      `UPDATE buyer_offers SET status = 'accepted', updated_at = datetime('now') WHERE id = ?`
    ).run(offer.id);

    db.prepare(
      `UPDATE buyer_offers SET status = 'rejected', updated_at = datetime('now') WHERE listing_id = ? AND id != ? AND status = 'pending'`
    ).run(listing.id, offer.id);

    // Expire any remaining open counteroffers on other offers of this listing
    db.prepare(
      `
      UPDATE negotiation_counteroffers
      SET status = 'expired', updated_at = datetime('now')
      WHERE listing_id = ? AND offer_id != ? AND status IN ('draft', 'sent')
    `
    ).run(listing.id, offer.id);

    db.prepare(
      `UPDATE crop_listings SET status = 'accepted', updated_at = datetime('now') WHERE id = ?`
    ).run(listing.id);

    const res = db
      .prepare(
        `
        INSERT INTO sales (
          listing_id, offer_id, farmer_id, buyer_id,
          final_price_per_quintal, quantity_kg, subtotal_inr, additional_charges_inr, total_amount_inr,
          pickup_or_delivery, status, payment_status
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', 'pending')
      `
      )
      .run(
        listing.id,
        offer.id,
        farmerId,
        offer.buyerId,
        offer.offeredPricePerQuintal,
        offer.quantityKg,
        subtotalInr,
        additionalChargesInr,
        totalAmountInr,
        offer.pickupOrDelivery
      );

    saleId = Number(res.lastInsertRowid);
    const todayDigits = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const transactionCode = `CC-TXN-${todayDigits}-${String(saleId).padStart(4, '0')}`;
    db.prepare(`UPDATE sales SET transaction_code = ? WHERE id = ?`).run(transactionCode, saleId);

    createNotification(db, {
      userId: offer.buyerId,
      type: 'offer_accepted',
      title: `Your Offer Was Accepted! — ${listing.cropName}`,
      message: `${listing.farmerName} accepted your offer of ₹${offer.offeredPricePerQuintal.toLocaleString('en-IN')}/quintal for ${offer.quantityKg} kg of ${listing.cropName}.`,
      relatedEntityType: 'sale',
      relatedEntityId: saleId,
    });

    for (const rejected of otherPendingOffers) {
      createNotification(db, {
        userId: rejected.buyerId,
        type: 'offer_rejected',
        title: `Listing Closed — ${listing.cropName}`,
        message: `The farmer selected another buyer offer for ${listing.cropName}.`,
        relatedEntityType: 'offer',
        relatedEntityId: rejected.id,
      });
    }

    createNotification(db, {
      userId: farmerId,
      type: 'sale_confirmed',
      title: `Deal Confirmed — ${listing.cropName}`,
      message: `You accepted ${offer.buyerBusinessName}'s offer of ₹${offer.offeredPricePerQuintal.toLocaleString('en-IN')}/quintal (Total ₹${totalAmountInr.toLocaleString('en-IN')}).`,
      relatedEntityType: 'sale',
      relatedEntityId: saleId,
    });

    recordAuditLog(db, {
      actorUserId: farmerId,
      actorRole: 'farmer',
      action: 'sale_finalized',
      entityType: 'sale',
      entityId: saleId,
      details: {
        transactionCode,
        offerId: offer.id,
        listingId: listing.id,
        subtotalInr,
        additionalChargesInr,
        totalAmountInr,
      },
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getSaleById(db, saleId)!;
}

export function completeSale(
  db: DatabaseSync,
  farmerId: number,
  saleId: number
): SaleRecord {
  const sale = getSaleById(db, saleId);
  if (!sale) throw new Error('Sale not found.');
  if (sale.farmerId !== farmerId) {
    throw new Error('Only the farmer can mark this sale as completed.');
  }
  if (sale.status === 'completed') {
    return sale;
  }
  if (sale.status !== 'confirmed') {
    throw new Error('Only confirmed sales can be marked completed.');
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `
      UPDATE sales
      SET status = 'completed', completed_at = datetime('now')
      WHERE id = ?
    `
    ).run(saleId);

    db.prepare(
      `
      UPDATE crop_listings
      SET status = 'completed', updated_at = datetime('now')
      WHERE id = ?
    `
    ).run(sale.listingId);

    awardRewardPoints(db, {
      userId: farmerId,
      actionType: 'completed_sale',
      referenceId: saleId,
      description: `Completed sale of ${sale.quantityKg} kg ${sale.cropName} to ${sale.buyerBusinessName}`,
    });

    createNotification(db, {
      userId: farmerId,
      type: 'reward',
      title: 'Sale Completed! +100 Reward Points',
      message: `Your ${sale.cropName} sale (₹${sale.totalAmountInr.toLocaleString('en-IN')}) is complete. You earned 100 reward points.`,
      relatedEntityType: 'sale',
      relatedEntityId: saleId,
    });

    createNotification(db, {
      userId: sale.buyerId,
      type: 'sale_completed',
      title: `Sale Completed — ${sale.cropName}`,
      message: `${sale.farmerName} marked the ${sale.cropName} delivery (${sale.quantityKg} kg) as completed.`,
      relatedEntityType: 'sale',
      relatedEntityId: saleId,
    });

    recordAuditLog(db, {
      actorUserId: farmerId,
      actorRole: 'farmer',
      action: 'sale_completed',
      entityType: 'sale',
      entityId: saleId,
      details: { transactionCode: sale.transactionCode },
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getSaleById(db, saleId)!;
}

const VALID_PAYMENT_STATUSES: PaymentStatus[] = ['pending', 'paid', 'failed'];

export function updateSalePaymentStatus(
  db: DatabaseSync,
  actor: AuthUser,
  saleId: number,
  input: { paymentStatus: PaymentStatus; paymentReference?: string | null }
): SaleRecord {
  const sale = getSaleById(db, saleId);
  if (!sale) throw new Error('Transaction not found.');
  if (sale.farmerId !== actor.id && sale.buyerId !== actor.id) {
    throw new Error('You are not authorized to update payment details for this transaction.');
  }
  if (!VALID_PAYMENT_STATUSES.includes(input.paymentStatus)) {
    throw new Error('Payment status must be pending, paid, or failed.');
  }

  const ref =
    input.paymentReference !== undefined && input.paymentReference !== null
      ? input.paymentReference.trim().slice(0, 80) || null
      : sale.paymentReference;

  db.prepare(
    `UPDATE sales SET payment_status = ?, payment_reference = ? WHERE id = ?`
  ).run(input.paymentStatus, ref, saleId);

  recordAuditLog(db, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'payment_status_updated',
    entityType: 'sale',
    entityId: saleId,
    details: {
      previousStatus: sale.paymentStatus,
      paymentStatus: input.paymentStatus,
      paymentReference: ref,
    },
  });

  const counterpartyId = actor.id === sale.farmerId ? sale.buyerId : sale.farmerId;
  createNotification(db, {
    userId: counterpartyId,
    type: 'payment_updated',
    title: `Payment Status Updated — ${sale.cropName}`,
    message: `Payment for ${sale.transactionCode} was updated to ${input.paymentStatus.toUpperCase()}${ref ? ` (Ref: ${ref})` : ''}.`,
    relatedEntityType: 'sale',
    relatedEntityId: saleId,
  });

  return getSaleById(db, saleId)!;
}

export function cancelSale(
  db: DatabaseSync,
  actor: AuthUser,
  saleId: number
): SaleRecord {
  const sale = getSaleById(db, saleId);
  if (!sale) throw new Error('Transaction not found.');
  if (sale.farmerId !== actor.id) {
    throw new Error('Only the farmer can cancel an uncompleted sale.');
  }
  if (sale.status !== 'confirmed') {
    throw new Error('Only confirmed (not yet completed) sales can be cancelled.');
  }
  if (sale.paymentStatus === 'paid') {
    throw new Error('Cannot cancel a sale that is already marked as paid.');
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE sales SET status = 'cancelled', cancelled_at = datetime('now') WHERE id = ?`
    ).run(saleId);
    db.prepare(
      `UPDATE crop_listings SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?`
    ).run(sale.listingId);

    recordAuditLog(db, {
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'sale_cancelled',
      entityType: 'sale',
      entityId: saleId,
      details: { transactionCode: sale.transactionCode },
    });

    createNotification(db, {
      userId: sale.buyerId,
      type: 'sale_cancelled',
      title: `Transaction Cancelled — ${sale.cropName}`,
      message: `${sale.farmerName} cancelled transaction ${sale.transactionCode}.`,
      relatedEntityType: 'sale',
      relatedEntityId: saleId,
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getSaleById(db, saleId)!;
}

export function listSalesForFarmer(db: DatabaseSync, farmerId: number): SaleRecord[] {
  const rows = db
    .prepare(`${SALE_SELECT} WHERE s.farmer_id = ? ORDER BY s.created_at DESC, s.id DESC`)
    .all(farmerId) as unknown as RawSaleRow[];
  return rows.map(mapSale);
}

export function listSalesForBuyer(db: DatabaseSync, buyerId: number): SaleRecord[] {
  const rows = db
    .prepare(`${SALE_SELECT} WHERE s.buyer_id = ? ORDER BY s.created_at DESC, s.id DESC`)
    .all(buyerId) as unknown as RawSaleRow[];
  return rows.map(mapSale);
}
