import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseCsvLine, parseMarketPricesCsv } from './parser';
import { DEFAULT_CSV_RELATIVE_PATH } from '../db/ingestMarketPrices';

test('parseCsvLine handles quoted fields containing commas', () => {
  const line =
    '2026-11-28,2026-11-28,Oil Seeds,"Sesamum(Sesame,Gingelly,Til)",10346.0,13784.19,363.28,INR per quintal,metric tonnes,Marketwise Price & Arrival Report (28-11-2026)';
  const cols = parseCsvLine(line);
  assert.equal(cols.length, 10);
  assert.equal(cols[3], 'Sesamum(Sesame,Gingelly,Til)');
  assert.equal(cols[4], '10346.0');
});

test('parseMarketPricesCsv parses all 75 real CSV rows and preserves missing values as null', () => {
  const csvPath = path.resolve(process.cwd(), DEFAULT_CSV_RELATIVE_PATH);
  const content = fs.readFileSync(csvPath, 'utf-8');
  const rows = parseMarketPricesCsv(content);

  assert.equal(rows.length, 75);

  const distinctCommodities = new Set(rows.map((r) => r.commodity));
  assert.equal(distinctCommodities.size, 25);

  // Tomato on 2026-11-28: MSP is missing (null), modal price is 1375.58, arrival is 9814.96
  const tomatoLatest = rows.find(
    (r) => r.commodity === 'Tomato' && r.priceDate === '2026-11-28'
  );
  assert.ok(tomatoLatest, 'Expected Tomato record for 2026-11-28');
  assert.equal(tomatoLatest.mspRsPerQuintal, null);
  assert.equal(tomatoLatest.modalPriceRsPerQuintal, 1375.58);
  assert.equal(tomatoLatest.arrivalMetricTonnes, 9814.96);
  assert.equal(tomatoLatest.priceUnit, 'INR per quintal');
  assert.equal(tomatoLatest.arrivalUnit, 'metric tonnes');

  // Jute on 2026-11-28: MSP exists (5650), modal price and arrival are missing (null)
  const juteLatest = rows.find(
    (r) => r.commodity === 'Jute' && r.priceDate === '2026-11-28'
  );
  assert.ok(juteLatest, 'Expected Jute record for 2026-11-28');
  assert.equal(juteLatest.mspRsPerQuintal, 5650);
  assert.equal(juteLatest.modalPriceRsPerQuintal, null);
  assert.equal(juteLatest.arrivalMetricTonnes, null);

  // Sesamum quoted commodity name
  const sesamum = rows.find(
    (r) => r.commodity === 'Sesamum(Sesame,Gingelly,Til)' && r.priceDate === '2026-11-28'
  );
  assert.ok(sesamum, 'Expected quoted Sesamum commodity to parse intact');
  assert.equal(sesamum.mspRsPerQuintal, 10346);
  assert.equal(sesamum.modalPriceRsPerQuintal, 13784.19);
});
