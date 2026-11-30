import fs from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import type {
  AuthUser,
  LanguageCode,
  ReportPeriodType,
  SaleRecord,
  TransactionReportAnomaly,
  TransactionReportCounterpartyRow,
  TransactionReportCropRow,
  TransactionReportRecord,
  TransactionReportSummary,
  UserRole,
} from '../../shared/types.ts';
import { listSalesForBuyer, listSalesForFarmer } from '../db/repositories/sales.ts';
import { recordAuditLog } from '../db/repositories/audit.ts';
import { renderTransactionReportPdf } from '../pdf/reportPdf.ts';
import { resolvePrivateDocumentPath } from '../pdf/pdfFonts.ts';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function resolveReportDateRange(input: {
  periodType: ReportPeriodType;
  startDate?: string;
  endDate?: string;
  now?: Date;
}): { periodType: ReportPeriodType; startDate: string; endDate: string } {
  const now = input.now ?? new Date();
  const today = toIsoDate(now);

  if (input.periodType === 'daily') {
    const target = input.startDate && /^\d{4}-\d{2}-\d{2}$/.test(input.startDate) ? input.startDate : today;
    return { periodType: 'daily', startDate: target, endDate: target };
  }

  if (input.periodType === 'weekly') {
    const start = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    return { periodType: 'weekly', startDate: toIsoDate(start), endDate: today };
  }

  if (input.periodType === 'monthly') {
    const firstOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    return { periodType: 'monthly', startDate: toIsoDate(firstOfMonth), endDate: today };
  }

  // Custom date range
  const startStr = input.startDate?.trim().slice(0, 10) ?? '';
  const endStr = input.endDate?.trim().slice(0, 10) ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startStr) || !/^\d{4}-\d{2}-\d{2}$/.test(endStr)) {
    throw new Error('Custom date range requires valid startDate and endDate (YYYY-MM-DD).');
  }
  if (startStr > endStr) {
    throw new Error('Start date cannot be after end date.');
  }
  return { periodType: 'custom', startDate: startStr, endDate: endStr };
}

/**
 * Pure deterministic transaction report aggregator.
 * Computes verified KPIs, crop summaries, buyer/farmer summaries, payment breakdowns, and anomaly flags.
 */
export function buildTransactionReportSummary(input: {
  sales: SaleRecord[];
  role: UserRole;
  userName: string;
  periodType: ReportPeriodType;
  startDate: string;
  endDate: string;
  now?: Date;
}): TransactionReportSummary {
  const now = input.now ?? new Date();

  const filtered = input.sales.filter((sale) => {
    const dateKey = String(sale.createdAt || '').slice(0, 10);
    return dateKey >= input.startDate && dateKey <= input.endDate;
  });

  let completedCount = 0;
  let pendingCount = 0;
  let cancelledCount = 0;
  let totalQuantityKg = 0;
  let totalValueInr = 0;

  const paymentSummary = {
    paidCount: 0,
    paidAmountInr: 0,
    pendingCount: 0,
    pendingAmountInr: 0,
    failedCount: 0,
    failedAmountInr: 0,
  };

  const cropMap = new Map<
    string,
    { count: number; qtyKg: number; valueInr: number; prices: number[] }
  >();
  const counterpartyMap = new Map<
    number,
    { id: number; name: string; count: number; qtyKg: number; valueInr: number }
  >();

  for (const sale of filtered) {
    if (sale.status === 'completed') completedCount += 1;
    else if (sale.status === 'cancelled') cancelledCount += 1;
    else pendingCount += 1;

    if (sale.status !== 'cancelled') {
      totalQuantityKg = round2(totalQuantityKg + sale.quantityKg);
      totalValueInr = round2(totalValueInr + sale.totalAmountInr);

      const cEntry = cropMap.get(sale.cropName) ?? {
        count: 0,
        qtyKg: 0,
        valueInr: 0,
        prices: [],
      };
      cEntry.count += 1;
      cEntry.qtyKg = round2(cEntry.qtyKg + sale.quantityKg);
      cEntry.valueInr = round2(cEntry.valueInr + sale.totalAmountInr);
      cEntry.prices.push(sale.finalPricePerQuintal);
      cropMap.set(sale.cropName, cEntry);

      const cpId = input.role === 'farmer' ? sale.buyerId : sale.farmerId;
      const cpName = input.role === 'farmer' ? sale.buyerBusinessName : sale.farmerName;
      const cpEntry = counterpartyMap.get(cpId) ?? {
        id: cpId,
        name: cpName,
        count: 0,
        qtyKg: 0,
        valueInr: 0,
      };
      cpEntry.count += 1;
      cpEntry.qtyKg = round2(cpEntry.qtyKg + sale.quantityKg);
      cpEntry.valueInr = round2(cpEntry.valueInr + sale.totalAmountInr);
      counterpartyMap.set(cpId, cpEntry);
    }

    if (sale.paymentStatus === 'paid') {
      paymentSummary.paidCount += 1;
      paymentSummary.paidAmountInr = round2(paymentSummary.paidAmountInr + sale.totalAmountInr);
    } else if (sale.paymentStatus === 'failed') {
      paymentSummary.failedCount += 1;
      paymentSummary.failedAmountInr = round2(paymentSummary.failedAmountInr + sale.totalAmountInr);
    } else {
      paymentSummary.pendingCount += 1;
      paymentSummary.pendingAmountInr = round2(
        paymentSummary.pendingAmountInr + sale.totalAmountInr
      );
    }
  }

  const cropSummary: TransactionReportCropRow[] = Array.from(cropMap.entries())
    .map(([cropName, entry]) => ({
      cropName,
      transactionCount: entry.count,
      totalQuantityKg: entry.qtyKg,
      totalValueInr: entry.valueInr,
      averagePricePerQuintal:
        entry.qtyKg > 0 ? round2((entry.valueInr / entry.qtyKg) * 100) : 0,
    }))
    .sort((a, b) => b.totalValueInr - a.totalValueInr);

  const counterpartySummary: TransactionReportCounterpartyRow[] = Array.from(
    counterpartyMap.values()
  )
    .map((entry) => ({
      counterpartyId: entry.id,
      counterpartyName: entry.name,
      transactionCount: entry.count,
      totalQuantityKg: entry.qtyKg,
      totalValueInr: entry.valueInr,
    }))
    .sort((a, b) => b.totalValueInr - a.totalValueInr);

  // Deterministic anomaly detection for human review (never invents issues)
  const anomalies: TransactionReportAnomaly[] = [];

  const failedSales = filtered.filter((s) => s.paymentStatus === 'failed');
  if (failedSales.length > 0) {
    anomalies.push({
      code: 'failed_payments',
      severity: 'warning',
      title: `${failedSales.length} transaction(s) have a FAILED payment status`,
      detail: `Review payment references for ${failedSales.map((s) => s.transactionCode).join(', ')} totalling ₹${paymentSummary.failedAmountInr.toLocaleString('en-IN')}.`,
      relatedSaleIds: failedSales.map((s) => s.id),
    });
  }

  const completedUnpaid = filtered.filter(
    (s) => s.status === 'completed' && s.paymentStatus === 'pending'
  );
  if (completedUnpaid.length > 0) {
    anomalies.push({
      code: 'completed_unpaid',
      severity: 'warning',
      title: `${completedUnpaid.length} completed delivery(s) still show PENDING payment`,
      detail: `Delivery is marked completed for ${completedUnpaid.map((s) => s.transactionCode).join(', ')}, but payment has not yet been recorded as paid.`,
      relatedSaleIds: completedUnpaid.map((s) => s.id),
    });
  }

  const cancelledSales = filtered.filter((s) => s.status === 'cancelled');
  if (cancelledSales.length > 0) {
    anomalies.push({
      code: 'cancelled_trades',
      severity: 'info',
      title: `${cancelledSales.length} cancelled transaction(s) in this period`,
      detail: `Cancelled transactions (${cancelledSales.map((s) => s.transactionCode).join(', ')}) are excluded from active trade value totals.`,
      relatedSaleIds: cancelledSales.map((s) => s.id),
    });
  }

  // Flag wide unit-price variance (>25%) within the same crop
  for (const [cropName, entry] of cropMap.entries()) {
    if (entry.prices.length >= 2) {
      const minP = Math.min(...entry.prices);
      const maxP = Math.max(...entry.prices);
      if (minP > 0 && (maxP - minP) / minP >= 0.25) {
        anomalies.push({
          code: `price_variance_${cropName.toLowerCase()}`,
          severity: 'info',
          title: `Wide unit-price spread on ${cropName}`,
          detail: `${cropName} traded between ₹${minP.toLocaleString('en-IN')}/qtl and ₹${maxP.toLocaleString('en-IN')}/qtl (${Math.round(((maxP - minP) / minP) * 100)}% variation) in this period.`,
          relatedSaleIds: filtered.filter((s) => s.cropName === cropName).map((s) => s.id),
        });
      }
    }
  }

  return {
    role: input.role,
    userName: input.userName,
    periodType: input.periodType,
    startDate: input.startDate,
    endDate: input.endDate,
    generatedAt: now.toISOString(),
    totalTransactions: filtered.length,
    totalQuantityKg,
    totalValueInr,
    completedCount,
    pendingCount,
    cancelledCount,
    paymentSummary,
    cropSummary,
    counterpartySummary,
    anomalies,
    transactions: filtered,
  };
}

export function getUserTransactionReportSummary(
  db: DatabaseSync,
  user: AuthUser,
  input: { periodType: ReportPeriodType; startDate?: string; endDate?: string }
): TransactionReportSummary {
  const range = resolveReportDateRange(input);
  const sales =
    user.role === 'farmer' ? listSalesForFarmer(db, user.id) : listSalesForBuyer(db, user.id);
  const displayName =
    user.role === 'buyer' ? user.buyerProfile?.businessName || user.fullName : user.fullName;

  return buildTransactionReportSummary({
    sales,
    role: user.role,
    userName: displayName,
    periodType: range.periodType,
    startDate: range.startDate,
    endDate: range.endDate,
  });
}

export async function generateAndStoreTransactionReport(
  db: DatabaseSync,
  user: AuthUser,
  input: {
    periodType: ReportPeriodType;
    startDate?: string;
    endDate?: string;
    language?: LanguageCode;
  }
): Promise<{ report: TransactionReportRecord; summary: TransactionReportSummary }> {
  const summary = getUserTransactionReportSummary(db, user, input);
  const language: LanguageCode = input.language ?? user.preferredLanguage ?? 'en-IN';
  const rendered = await renderTransactionReportPdf(summary, language, `u${user.id}-${Date.now()}`);

  const res = db
    .prepare(
      `
      INSERT INTO transaction_reports (
        user_id, role, period_type, start_date, end_date,
        total_transactions, total_quantity_kg, total_value_inr,
        summary_json, pdf_file_path
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      user.id,
      user.role,
      summary.periodType,
      summary.startDate,
      summary.endDate,
      summary.totalTransactions,
      summary.totalQuantityKg,
      summary.totalValueInr,
      JSON.stringify(summary),
      rendered.filePath
    );

  const reportId = Number(res.lastInsertRowid);

  recordAuditLog(db, {
    actorUserId: user.id,
    actorRole: user.role,
    action: 'transaction_report_generated',
    entityType: 'transaction_report',
    entityId: reportId,
    details: {
      periodType: summary.periodType,
      startDate: summary.startDate,
      endDate: summary.endDate,
      totalTransactions: summary.totalTransactions,
      totalValueInr: summary.totalValueInr,
    },
  });

  const row = db
    .prepare(
      `SELECT id, user_id, role, period_type, start_date, end_date, total_transactions, total_quantity_kg, total_value_inr, created_at FROM transaction_reports WHERE id = ?`
    )
    .get(reportId) as {
    id: number;
    user_id: number;
    role: UserRole;
    period_type: ReportPeriodType;
    start_date: string;
    end_date: string;
    total_transactions: number;
    total_quantity_kg: number;
    total_value_inr: number;
    created_at: string;
  };

  return {
    report: {
      id: Number(row.id),
      userId: Number(row.user_id),
      role: row.role,
      periodType: row.period_type,
      startDate: String(row.start_date),
      endDate: String(row.end_date),
      totalTransactions: Number(row.total_transactions),
      totalQuantityKg: Number(row.total_quantity_kg),
      totalValueInr: Number(row.total_value_inr),
      createdAt: String(row.created_at),
    },
    summary,
  };
}

export function listUserTransactionReports(
  db: DatabaseSync,
  userId: number
): TransactionReportRecord[] {
  const rows = db
    .prepare(
      `
      SELECT id, user_id, role, period_type, start_date, end_date,
             total_transactions, total_quantity_kg, total_value_inr, created_at
      FROM transaction_reports
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT 20
    `
    )
    .all(userId) as Array<{
    id: number;
    user_id: number;
    role: UserRole;
    period_type: ReportPeriodType;
    start_date: string;
    end_date: string;
    total_transactions: number;
    total_quantity_kg: number;
    total_value_inr: number;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: Number(row.id),
    userId: Number(row.user_id),
    role: row.role,
    periodType: row.period_type,
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    totalTransactions: Number(row.total_transactions),
    totalQuantityKg: Number(row.total_quantity_kg),
    totalValueInr: Number(row.total_value_inr),
    createdAt: String(row.created_at),
  }));
}

export async function getReportPdfBufferForDownload(
  db: DatabaseSync,
  reportId: number,
  userId: number
): Promise<{ buffer: Buffer; filename: string }> {
  const row = db
    .prepare(
      `
      SELECT id, user_id, period_type, start_date, end_date, summary_json, pdf_file_path
      FROM transaction_reports
      WHERE id = ?
      LIMIT 1
    `
    )
    .get(reportId) as
    | {
        id: number;
        user_id: number;
        period_type: ReportPeriodType;
        start_date: string;
        end_date: string;
        summary_json: string;
        pdf_file_path: string;
      }
    | undefined;

  if (!row) throw new Error('Transaction report not found.');
  if (Number(row.user_id) !== userId) {
    throw new Error('You are not authorized to download this report.');
  }

  const filename = `CropConnect-Report-${row.period_type}-${row.start_date}-to-${row.end_date}.pdf`;
  const safePath = resolvePrivateDocumentPath(row.pdf_file_path);
  if (safePath) {
    return { buffer: fs.readFileSync(safePath), filename };
  }

  // Regenerate from persisted verified summary if disk file was cleaned
  const summary = JSON.parse(row.summary_json) as TransactionReportSummary;
  const rendered = await renderTransactionReportPdf(summary, 'en-IN', `r${row.id}`);
  db.prepare(`UPDATE transaction_reports SET pdf_file_path = ? WHERE id = ?`).run(
    rendered.filePath,
    row.id
  );
  return { buffer: rendered.buffer, filename };
}
