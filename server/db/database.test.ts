import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from './connection';
import { CORE_TABLES, initializeSchema } from './schema';
import { ingestMarketPricesFromCsv } from './ingestMarketPrices';
import {
  getMarketDatasetSummary,
  listCommoditySnapshots,
  listMarketPriceRecords,
} from './repositories/marketPrices';

test('schema initializes all required CropConnect tables with foreign keys enabled', () => {
  const db = openDatabase(':memory:');
  try {
    initializeSchema(db);
    const tables = db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`)
      .all() as Array<{ name: string }>;
    const tableNames = new Set(tables.map((t) => t.name));

    for (const expectedTable of CORE_TABLES) {
      assert.ok(tableNames.has(expectedTable), `Missing expected table: ${expectedTable}`);
    }

    const fkPragma = db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };
    assert.equal(fkPragma.foreign_keys, 1);
  } finally {
    db.close();
  }
});

test('CSV ingestion is idempotent and queries preserve missing MSP and daily prices', () => {
  const db = openDatabase(':memory:');
  try {
    initializeSchema(db);

    const first = ingestMarketPricesFromCsv(db);
    assert.equal(first.rowsProcessed, 75);
    assert.equal(first.totalRowsInTable, 75);
    assert.equal(first.distinctCommodities, 25);

    // Second ingestion should upsert without creating duplicate rows
    const second = ingestMarketPricesFromCsv(db);
    assert.equal(second.totalRowsInTable, 75);
    assert.equal(second.distinctCommodities, 25);

    const summary = getMarketDatasetSummary(db);
    assert.equal(summary.totalRecords, 75);
    assert.equal(summary.totalCommodities, 25);
    assert.equal(summary.reportDate, '2026-11-28');
    assert.deepEqual(summary.priceDates, ['2026-11-28', '2026-11-27', '2026-11-26']);
    assert.deepEqual(summary.missingMspCommodities, ['Onion', 'Potato', 'Tomato']);
    assert.equal(summary.missingModalPriceEntries.length, 4);

    // Filter by Vegetables group
    const vegSnapshots = listCommoditySnapshots(db, { group: 'Vegetables' });
    assert.equal(vegSnapshots.length, 3);
    const tomato = vegSnapshots.find((s) => s.commodity === 'Tomato');
    assert.ok(tomato);
    assert.equal(tomato.mspRsPerQuintal, null);
    assert.equal(tomato.latestAvailableModalPrice, 1375.58);
    assert.equal(tomato.latestAvailableModalPriceDate, '2026-11-28');
    assert.equal(tomato.history.length, 3);

    // Search for Jute verifies fallback to latest available date (2026-11-27) while keeping 2026-11-28 null
    const juteSnapshots = listCommoditySnapshots(db, { query: 'jute' });
    assert.equal(juteSnapshots.length, 1);
    assert.equal(juteSnapshots[0].latestRecord.priceDate, '2026-11-28');
    assert.equal(juteSnapshots[0].latestRecord.modalPriceRsPerQuintal, null);
    assert.equal(juteSnapshots[0].latestAvailableModalPrice, 325);
    assert.equal(juteSnapshots[0].latestAvailableModalPriceDate, '2026-11-27');

    // Verify raw record query filtering
    const tomatoRecords = listMarketPriceRecords(db, { query: 'Tomato' });
    assert.equal(tomatoRecords.length, 3);
  } finally {
    db.close();
  }
});
