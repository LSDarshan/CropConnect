import type { DatabaseSync } from 'node:sqlite';
import type {
  CommodityMarketSnapshot,
  MarketDatasetSummary,
  MarketPriceRecord,
} from '../../../shared/types.ts';
import { matchCommoditiesFromQuery } from '../../../shared/cropNames.ts';

interface RawMarketRow {
  id: number;
  report_date: string;
  price_date: string;
  commodity_group: string;
  commodity: string;
  msp_rs_per_quintal: number | null;
  modal_price_rs_per_quintal: number | null;
  arrival_metric_tonnes: number | null;
  price_unit: string;
  arrival_unit: string;
  source_report: string;
}

function mapRow(row: RawMarketRow): MarketPriceRecord {
  return {
    id: Number(row.id),
    reportDate: String(row.report_date),
    priceDate: String(row.price_date),
    commodityGroup: String(row.commodity_group),
    commodity: String(row.commodity),
    mspRsPerQuintal: row.msp_rs_per_quintal === null ? null : Number(row.msp_rs_per_quintal),
    modalPriceRsPerQuintal:
      row.modal_price_rs_per_quintal === null ? null : Number(row.modal_price_rs_per_quintal),
    arrivalMetricTonnes:
      row.arrival_metric_tonnes === null ? null : Number(row.arrival_metric_tonnes),
    priceUnit: String(row.price_unit),
    arrivalUnit: String(row.arrival_unit),
    sourceReport: String(row.source_report),
  };
}

export function listMarketPriceRecords(
  db: DatabaseSync,
  filters: { group?: string; query?: string; commodities?: string[] } = {}
): MarketPriceRecord[] {
  const conditions: string[] = [];
  const params: Array<string> = [];

  if (filters.group && filters.group.trim() !== '' && filters.group !== 'All') {
    conditions.push('commodity_group = ?');
    params.push(filters.group.trim());
  }

  if (filters.commodities && filters.commodities.length > 0) {
    const placeholders = filters.commodities.map(() => '?').join(',');
    conditions.push(`commodity IN (${placeholders})`);
    params.push(...filters.commodities);
  } else if (filters.query && filters.query.trim() !== '') {
    const q = filters.query.trim();
    const matchedCommodities = matchCommoditiesFromQuery(q);
    const likePattern = `%${q.toLowerCase()}%`;

    if (matchedCommodities.length > 0) {
      const placeholders = matchedCommodities.map(() => '?').join(',');
      conditions.push(
        `(LOWER(commodity) LIKE ? OR LOWER(commodity_group) LIKE ? OR commodity IN (${placeholders}))`
      );
      params.push(likePattern, likePattern, ...matchedCommodities);
    } else {
      conditions.push('(LOWER(commodity) LIKE ? OR LOWER(commodity_group) LIKE ?)');
      params.push(likePattern, likePattern);
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `
      SELECT
        id,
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
      FROM market_price_records
      ${whereClause}
      ORDER BY commodity_group ASC, commodity ASC, price_date DESC
    `
    )
    .all(...params) as unknown as RawMarketRow[];

  return rows.map(mapRow);
}

export function listCommoditySnapshots(
  db: DatabaseSync,
  filters: { group?: string; query?: string; commodities?: string[] } = {}
): CommodityMarketSnapshot[] {
  const records = listMarketPriceRecords(db, filters);
  const grouped = new Map<string, MarketPriceRecord[]>();

  for (const record of records) {
    const existing = grouped.get(record.commodity);
    if (existing) {
      existing.push(record);
    } else {
      grouped.set(record.commodity, [record]);
    }
  }

  const snapshots: CommodityMarketSnapshot[] = [];

  for (const [commodity, history] of grouped.entries()) {
    const latestRecord = history[0];
    const latestWithModal = history.find((r) => r.modalPriceRsPerQuintal !== null) ?? null;

    snapshots.push({
      commodity,
      commodityGroup: latestRecord.commodityGroup,
      reportDate: latestRecord.reportDate,
      sourceReport: latestRecord.sourceReport,
      priceUnit: latestRecord.priceUnit,
      arrivalUnit: latestRecord.arrivalUnit,
      mspRsPerQuintal: latestRecord.mspRsPerQuintal,
      latestRecord,
      latestAvailableModalPrice: latestWithModal?.modalPriceRsPerQuintal ?? null,
      latestAvailableModalPriceDate: latestWithModal?.priceDate ?? null,
      latestAvailableArrival: latestWithModal?.arrivalMetricTonnes ?? null,
      history,
    });
  }

  return snapshots;
}

export function getMarketDatasetSummary(db: DatabaseSync): MarketDatasetSummary {
  const totals = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total_records,
        COUNT(DISTINCT commodity) AS total_commodities,
        MAX(report_date) AS report_date,
        MAX(source_report) AS source_report
      FROM market_price_records
    `
    )
    .get() as {
    total_records: number;
    total_commodities: number;
    report_date: string | null;
    source_report: string | null;
  };

  const groups = db
    .prepare(
      `
      SELECT commodity_group, COUNT(DISTINCT commodity) AS commodity_count
      FROM market_price_records
      GROUP BY commodity_group
      ORDER BY commodity_group ASC
    `
    )
    .all() as Array<{ commodity_group: string; commodity_count: number }>;

  const priceDates = db
    .prepare(
      `
      SELECT DISTINCT price_date
      FROM market_price_records
      ORDER BY price_date DESC
    `
    )
    .all() as Array<{ price_date: string }>;

  const missingMsp = db
    .prepare(
      `
      SELECT DISTINCT commodity
      FROM market_price_records
      WHERE msp_rs_per_quintal IS NULL
      ORDER BY commodity ASC
    `
    )
    .all() as Array<{ commodity: string }>;

  const missingModal = db
    .prepare(
      `
      SELECT commodity, price_date
      FROM market_price_records
      WHERE modal_price_rs_per_quintal IS NULL
      ORDER BY commodity ASC, price_date DESC
    `
    )
    .all() as Array<{ commodity: string; price_date: string }>;

  return {
    totalRecords: Number(totals.total_records),
    totalCommodities: Number(totals.total_commodities),
    commodityGroups: groups.map((g) => ({
      group: String(g.commodity_group),
      commodityCount: Number(g.commodity_count),
    })),
    reportDate: totals.report_date ? String(totals.report_date) : null,
    priceDates: priceDates.map((d) => String(d.price_date)),
    sourceReport: totals.source_report ? String(totals.source_report) : null,
    missingMspCommodities: missingMsp.map((m) => String(m.commodity)),
    missingModalPriceEntries: missingModal.map((m) => ({
      commodity: String(m.commodity),
      priceDate: String(m.price_date),
    })),
  };
}
