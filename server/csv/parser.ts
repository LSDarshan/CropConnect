export interface ParsedMarketPriceRow {
  reportDate: string;
  priceDate: string;
  commodityGroup: string;
  commodity: string;
  mspRsPerQuintal: number | null;
  modalPriceRsPerQuintal: number | null;
  arrivalMetricTonnes: number | null;
  priceUnit: string;
  arrivalUnit: string;
  sourceReport: string;
}

const REQUIRED_HEADERS = [
  'report_date',
  'price_date',
  'commodity_group',
  'commodity',
  'msp_rs_per_quintal',
  'modal_price_rs_per_quintal',
  'arrival_metric_tonnes',
  'price_unit',
  'arrival_unit',
  'source_report',
] as const;

/**
 * Parses a single RFC-4180 CSV line, preserving commas inside quoted values
 * (e.g., "Sesamum(Sesame,Gingelly,Til)") and unescaping doubled quotes.
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  fields.push(current.trim());
  return fields;
}

function parseNullableNumber(raw: string, fieldName: string, rowNum: number): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid numeric value "${raw}" for "${fieldName}" at CSV row ${rowNum}`);
  }
  return parsed;
}

/**
 * Parses CropConnect agricultural market-price CSV content into typed rows.
 * Preserves blank values as null and never fabricates missing prices or MSP.
 */
export function parseMarketPricesCsv(csvText: string): ParsedMarketPriceRow[] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const rawLines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (rawLines.length < 2) {
    throw new Error('Market prices CSV must contain a header row and at least one data row.');
  }

  const headers = parseCsvLine(rawLines[0]);
  const headerIndex = new Map<string, number>();
  headers.forEach((h, idx) => headerIndex.set(h, idx));

  for (const required of REQUIRED_HEADERS) {
    if (!headerIndex.has(required)) {
      throw new Error(`Missing required CSV column: ${required}`);
    }
  }

  const rows: ParsedMarketPriceRow[] = [];

  for (let lineIdx = 1; lineIdx < rawLines.length; lineIdx += 1) {
    const rowNum = lineIdx + 1;
    const cols = parseCsvLine(rawLines[lineIdx]);

    if (cols.length !== headers.length) {
      throw new Error(
        `Column count mismatch at CSV row ${rowNum}: expected ${headers.length}, got ${cols.length}`
      );
    }

    const get = (name: (typeof REQUIRED_HEADERS)[number]): string =>
      cols[headerIndex.get(name)!] ?? '';

    const reportDate = get('report_date');
    const priceDate = get('price_date');
    const commodityGroup = get('commodity_group');
    const commodity = get('commodity');
    const priceUnit = get('price_unit');
    const arrivalUnit = get('arrival_unit');
    const sourceReport = get('source_report');

    if (!reportDate || !priceDate || !commodityGroup || !commodity) {
      throw new Error(`Missing required identifier fields at CSV row ${rowNum}`);
    }

    rows.push({
      reportDate,
      priceDate,
      commodityGroup,
      commodity,
      mspRsPerQuintal: parseNullableNumber(get('msp_rs_per_quintal'), 'msp_rs_per_quintal', rowNum),
      modalPriceRsPerQuintal: parseNullableNumber(
        get('modal_price_rs_per_quintal'),
        'modal_price_rs_per_quintal',
        rowNum
      ),
      arrivalMetricTonnes: parseNullableNumber(
        get('arrival_metric_tonnes'),
        'arrival_metric_tonnes',
        rowNum
      ),
      priceUnit,
      arrivalUnit,
      sourceReport,
    });
  }

  return rows;
}
