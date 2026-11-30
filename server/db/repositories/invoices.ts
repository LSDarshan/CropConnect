import fs from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import type {
  LanguageCode,
  PaymentStatus,
  PickupOrDelivery,
  SaleRecord,
  SaleStatus,
  SmartInvoiceRecord,
} from '../../../shared/types.ts';
import { renderSmartInvoicePdf } from '../../pdf/invoicePdf.ts';
import { resolvePrivateDocumentPath } from '../../pdf/pdfFonts.ts';
import { recordAuditLog } from './audit.ts';

interface RawInvoiceRow {
  id: number;
  invoice_number: string;
  version: number;
  sale_id: number;
  transaction_code: string;
  farmer_id: number;
  farmer_name: string;
  farmer_village: string | null;
  farmer_district: string | null;
  farmer_phone: string | null;
  buyer_id: number;
  buyer_name: string;
  buyer_business_name: string | null;
  buyer_city: string | null;
  crop_name: string;
  quantity_kg: number;
  unit_label: string;
  agreed_price_per_quintal: number;
  subtotal_inr: number;
  additional_charges_inr: number;
  final_payable_inr: number;
  pickup_or_delivery: PickupOrDelivery;
  sale_status: SaleStatus;
  payment_status: PaymentStatus;
  payment_reference: string | null;
  pdf_file_path: string;
  generated_at: string;
  updated_at: string;
  listing_location: string;
}

const INVOICE_SELECT = `
  SELECT
    inv.id,
    inv.invoice_number,
    inv.version,
    inv.sale_id,
    inv.transaction_code,
    inv.farmer_id,
    fu.full_name AS farmer_name,
    fp.village AS farmer_village,
    fp.district AS farmer_district,
    fu.phone AS farmer_phone,
    inv.buyer_id,
    bu.full_name AS buyer_name,
    bp.business_name AS buyer_business_name,
    bp.city AS buyer_city,
    inv.crop_name,
    inv.quantity_kg,
    inv.unit_label,
    inv.agreed_price_per_quintal,
    inv.subtotal_inr,
    inv.additional_charges_inr,
    inv.final_payable_inr,
    s.pickup_or_delivery,
    s.status AS sale_status,
    inv.payment_status,
    inv.payment_reference,
    inv.pdf_file_path,
    inv.generated_at,
    inv.updated_at,
    l.location AS listing_location
  FROM invoices inv
  JOIN sales s ON s.id = inv.sale_id
  JOIN crop_listings l ON l.id = s.listing_id
  JOIN users fu ON fu.id = inv.farmer_id
  LEFT JOIN farmer_profiles fp ON fp.user_id = inv.farmer_id
  JOIN users bu ON bu.id = inv.buyer_id
  LEFT JOIN buyer_profiles bp ON bp.user_id = inv.buyer_id
`;

function mapInvoice(row: RawInvoiceRow): SmartInvoiceRecord & { pdfFilePath: string } {
  const farmerLoc = [row.farmer_village, row.farmer_district].filter(Boolean).join(', ');
  return {
    id: Number(row.id),
    invoiceNumber: String(row.invoice_number),
    version: Number(row.version),
    saleId: Number(row.sale_id),
    transactionCode: String(row.transaction_code),
    farmerId: Number(row.farmer_id),
    farmerName: String(row.farmer_name),
    farmerLocation: farmerLoc || String(row.listing_location || ''),
    farmerContact: row.farmer_phone ? String(row.farmer_phone) : null,
    buyerId: Number(row.buyer_id),
    buyerName: String(row.buyer_name),
    buyerBusinessName: String(row.buyer_business_name || row.buyer_name),
    buyerCity: String(row.buyer_city || ''),
    cropName: String(row.crop_name),
    quantityKg: Number(row.quantity_kg),
    unitLabel: String(row.unit_label || 'kg'),
    agreedPricePerQuintal: Number(row.agreed_price_per_quintal),
    subtotalInr: Number(row.subtotal_inr),
    additionalChargesInr: Number(row.additional_charges_inr),
    finalPayableInr: Number(row.final_payable_inr),
    pickupOrDelivery: row.pickup_or_delivery,
    saleStatus: row.sale_status,
    paymentStatus: row.payment_status,
    paymentReference: row.payment_reference ? String(row.payment_reference) : null,
    isGstInvoice: false,
    generatedAt: String(row.generated_at),
    updatedAt: String(row.updated_at),
    pdfFilePath: String(row.pdf_file_path),
  };
}

function toPublicInvoice(inv: SmartInvoiceRecord & { pdfFilePath: string }): SmartInvoiceRecord {
  const { pdfFilePath: _hidden, ...publicFields } = inv;
  return publicFields;
}

export function getInvoiceInternalById(
  db: DatabaseSync,
  invoiceId: number
): (SmartInvoiceRecord & { pdfFilePath: string }) | null {
  const row = db
    .prepare(`${INVOICE_SELECT} WHERE inv.id = ? LIMIT 1`)
    .get(invoiceId) as unknown as RawInvoiceRow | undefined;
  return row ? mapInvoice(row) : null;
}

export function getInvoiceBySaleId(
  db: DatabaseSync,
  saleId: number
): (SmartInvoiceRecord & { pdfFilePath: string }) | null {
  const row = db
    .prepare(`${INVOICE_SELECT} WHERE inv.sale_id = ? ORDER BY inv.version DESC LIMIT 1`)
    .get(saleId) as unknown as RawInvoiceRow | undefined;
  return row ? mapInvoice(row) : null;
}

/**
 * Idempotent Smart Invoice creator:
 * - Never creates duplicate invoice rows for the same (sale_id, version=1).
 * - Automatically generates and persists the PDF binary on disk.
 */
export async function ensureInvoiceForSale(
  db: DatabaseSync,
  sale: SaleRecord,
  options?: { language?: LanguageCode; forceRegeneratePdf?: boolean }
): Promise<SmartInvoiceRecord> {
  const language: LanguageCode = options?.language ?? 'en-IN';
  const existing = getInvoiceBySaleId(db, sale.id);

  if (existing) {
    const needsSync =
      existing.paymentStatus !== sale.paymentStatus ||
      existing.paymentReference !== sale.paymentReference ||
      existing.saleStatus !== sale.status;

    if (needsSync) {
      db.prepare(
        `
        UPDATE invoices
        SET payment_status = ?, payment_reference = ?, updated_at = datetime('now')
        WHERE id = ?
      `
      ).run(sale.paymentStatus, sale.paymentReference, existing.id);
    }

    const refreshed = getInvoiceInternalById(db, existing.id)!;
    const fileOk = resolvePrivateDocumentPath(refreshed.pdfFilePath) !== null;
    if (needsSync || !fileOk || options?.forceRegeneratePdf) {
      const rendered = await renderSmartInvoicePdf(toPublicInvoice(refreshed), language);
      if (rendered.filePath !== refreshed.pdfFilePath) {
        db.prepare(`UPDATE invoices SET pdf_file_path = ?, updated_at = datetime('now') WHERE id = ?`).run(
          rendered.filePath,
          refreshed.id
        );
      }
    }
    return toPublicInvoice(getInvoiceInternalById(db, existing.id)!);
  }

  const datePart = (sale.createdAt || new Date().toISOString()).slice(0, 10).replace(/-/g, '');
  const invoiceNumber = `CC-INV-${datePart}-${String(sale.id).padStart(4, '0')}`;
  const generatedAt = new Date().toISOString();

  const draftInvoice: SmartInvoiceRecord = {
    id: 0,
    invoiceNumber,
    version: 1,
    saleId: sale.id,
    transactionCode: sale.transactionCode,
    farmerId: sale.farmerId,
    farmerName: sale.farmerName,
    farmerLocation: [sale.farmerVillage, sale.farmerDistrict].filter(Boolean).join(', ') || sale.location,
    farmerContact: sale.farmerPhone ?? null,
    buyerId: sale.buyerId,
    buyerName: sale.buyerName,
    buyerBusinessName: sale.buyerBusinessName,
    buyerCity: sale.buyerCity ?? '',
    cropName: sale.cropName,
    quantityKg: sale.quantityKg,
    unitLabel: 'kg',
    agreedPricePerQuintal: sale.finalPricePerQuintal,
    subtotalInr: sale.subtotalInr,
    additionalChargesInr: sale.additionalChargesInr,
    finalPayableInr: sale.totalAmountInr,
    pickupOrDelivery: sale.pickupOrDelivery,
    saleStatus: sale.status,
    paymentStatus: sale.paymentStatus,
    paymentReference: sale.paymentReference,
    isGstInvoice: false,
    generatedAt,
    updatedAt: generatedAt,
  };

  const rendered = await renderSmartInvoicePdf(draftInvoice, language);

  try {
    const res = db
      .prepare(
        `
        INSERT INTO invoices (
          invoice_number, version, sale_id, transaction_code,
          farmer_id, buyer_id, crop_name, quantity_kg, unit_label,
          agreed_price_per_quintal, subtotal_inr, additional_charges_inr, final_payable_inr,
          payment_status, payment_reference, pdf_file_path, generated_at, updated_at
        )
        VALUES (?, 1, ?, ?, ?, ?, ?, ?, 'kg', ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        invoiceNumber,
        sale.id,
        sale.transactionCode,
        sale.farmerId,
        sale.buyerId,
        sale.cropName,
        sale.quantityKg,
        sale.finalPricePerQuintal,
        sale.subtotalInr,
        sale.additionalChargesInr,
        sale.totalAmountInr,
        sale.paymentStatus,
        sale.paymentReference,
        rendered.filePath,
        generatedAt,
        generatedAt
      );

    const newId = Number(res.lastInsertRowid);
    recordAuditLog(db, {
      actorRole: 'system',
      action: 'invoice_generated',
      entityType: 'invoice',
      entityId: newId,
      details: {
        invoiceNumber,
        saleId: sale.id,
        transactionCode: sale.transactionCode,
        finalPayableInr: sale.totalAmountInr,
      },
    });
    return toPublicInvoice(getInvoiceInternalById(db, newId)!);
  } catch (err) {
    // Handle rare race on UNIQUE(sale_id, version) idempotently
    const raced = getInvoiceBySaleId(db, sale.id);
    if (raced) return toPublicInvoice(raced);
    throw err;
  }
}

export function listInvoicesForUser(
  db: DatabaseSync,
  userId: number,
  role: 'farmer' | 'buyer'
): SmartInvoiceRecord[] {
  const whereClause = role === 'farmer' ? 'inv.farmer_id = ?' : 'inv.buyer_id = ?';
  const rows = db
    .prepare(`${INVOICE_SELECT} WHERE ${whereClause} ORDER BY inv.generated_at DESC, inv.id DESC`)
    .all(userId) as unknown as RawInvoiceRow[];
  return rows.map((row) => toPublicInvoice(mapInvoice(row)));
}

export async function getInvoicePdfBufferForDownload(
  db: DatabaseSync,
  invoiceId: number,
  userId: number,
  language?: LanguageCode
): Promise<{ invoice: SmartInvoiceRecord; buffer: Buffer; filename: string }> {
  const internal = getInvoiceInternalById(db, invoiceId);
  if (!internal) {
    throw new Error('Invoice not found.');
  }
  if (internal.farmerId !== userId && internal.buyerId !== userId) {
    throw new Error('You are not authorized to download this invoice.');
  }

  const publicInvoice = toPublicInvoice(internal);
  const safeFile = resolvePrivateDocumentPath(internal.pdfFilePath);

  // If a specific localized language was requested (kn-IN or hi-IN), render on demand cleanly
  // while keeping the canonical stored PDF intact on disk.
  if (language && language !== 'en-IN') {
    const rendered = await renderSmartInvoicePdf(publicInvoice, language);
    return {
      invoice: publicInvoice,
      buffer: rendered.buffer,
      filename: `${publicInvoice.invoiceNumber}.pdf`,
    };
  }

  if (safeFile) {
    return {
      invoice: publicInvoice,
      buffer: fs.readFileSync(safeFile),
      filename: `${publicInvoice.invoiceNumber}.pdf`,
    };
  }

  const regenerated = await renderSmartInvoicePdf(publicInvoice, language ?? 'en-IN');
  db.prepare(`UPDATE invoices SET pdf_file_path = ?, updated_at = datetime('now') WHERE id = ?`).run(
    regenerated.filePath,
    internal.id
  );
  return {
    invoice: publicInvoice,
    buffer: regenerated.buffer,
    filename: `${publicInvoice.invoiceNumber}.pdf`,
  };
}
