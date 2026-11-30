import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { parseMarketPricesCsv } from '../csv/parser.ts';

export const DEFAULT_CSV_RELATIVE_PATH = path.join(
  'public',
  'assets',
  'aistudio',
  'CropConnect_market_prices_f641b0f9.csv'
);

export interface IngestResult {
  csvPath: string;
  rowsProcessed: number;
  totalRowsInTable: number;
  distinctCommodities: number;
}

export function ingestMarketPricesFromCsv(
  db: DatabaseSync,
  csvPath: string = path.resolve(process.cwd(), DEFAULT_CSV_RELATIVE_PATH)
): IngestResult {
  if (!fs.existsSync(csvPath)) {
    throw new Error(`Market prices CSV file not found at ${csvPath}`);
  }

  const csvContent = fs.readFileSync(csvPath, 'utf-8');
  const rows = parseMarketPricesCsv(csvContent);

  const upsert = db.prepare(`
    INSERT INTO market_price_records (
      report_date,
      price_date,
      commodity_group,
      commodity,
      msp_rs_per_quintal,
      modal_price_rs_per_quintal,
      arrival_metric_tonnes,
      price_unit,
      arrival_unit,
      source_report
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(report_date, price_date, commodity) DO UPDATE SET
      commodity_group = excluded.commodity_group,
      msp_rs_per_quintal = excluded.msp_rs_per_quintal,
      modal_price_rs_per_quintal = excluded.modal_price_rs_per_quintal,
      arrival_metric_tonnes = excluded.arrival_metric_tonnes,
      price_unit = excluded.price_unit,
      arrival_unit = excluded.arrival_unit,
      source_report = excluded.source_report,
      ingested_at = datetime('now')
  `);

  db.exec('BEGIN');
  try {
    for (const row of rows) {
      upsert.run(
        row.reportDate,
        row.priceDate,
        row.commodityGroup,
        row.commodity,
        row.mspRsPerQuintal,
        row.modalPriceRsPerQuintal,
        row.arrivalMetricTonnes,
        row.priceUnit,
        row.arrivalUnit,
        row.sourceReport
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const counts = db
    .prepare(
      `SELECT COUNT(*) AS total_rows, COUNT(DISTINCT commodity) AS distinct_commodities FROM market_price_records`
    )
    .get() as { total_rows: number; distinct_commodities: number };

  return {
    csvPath,
    rowsProcessed: rows.length,
    totalRowsInTable: Number(counts.total_rows),
    distinctCommodities: Number(counts.distinct_commodities),
  };
}
