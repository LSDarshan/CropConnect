import type { DatabaseSync } from 'node:sqlite';

export const CORE_TABLES = [
  'users',
  'sessions',
  'farmer_profiles',
  'buyer_profiles',
  'crop_listings',
  'crop_images',
  'buyer_offers',
  'sales',
  'market_price_records',
  'rewards',
  'notifications',
] as const;

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT UNIQUE,
      email TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('farmer', 'buyer')),
      preferred_language TEXT NOT NULL DEFAULT 'kn-IN' CHECK (preferred_language IN ('kn-IN', 'hi-IN', 'en-IN')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS farmer_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      village TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT 'Karnataka',
      farm_size_acres REAL,
      primary_crops TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS buyer_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      business_name TEXT NOT NULL,
      business_type TEXT NOT NULL DEFAULT 'Wholesale Trader',
      city TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT 'Karnataka',
      verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS crop_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      crop_name TEXT NOT NULL,
      commodity_match TEXT,
      quantity_kg REAL NOT NULL CHECK (quantity_kg > 0),
      quantity_display TEXT NOT NULL,
      location TEXT NOT NULL,
      expected_price_per_quintal REAL NOT NULL CHECK (expected_price_per_quintal > 0),
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'completed', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS crop_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL REFERENCES crop_listings(id) ON DELETE CASCADE,
      file_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes >= 0),
      is_primary INTEGER NOT NULL DEFAULT 1 CHECK (is_primary IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS buyer_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL REFERENCES crop_listings(id) ON DELETE CASCADE,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      offered_price_per_quintal REAL NOT NULL CHECK (offered_price_per_quintal > 0),
      quantity_kg REAL NOT NULL CHECK (quantity_kg > 0),
      pickup_or_delivery TEXT NOT NULL CHECK (pickup_or_delivery IN ('farm_pickup', 'market_delivery', 'shared_transport')),
      delivery_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL UNIQUE REFERENCES crop_listings(id) ON DELETE RESTRICT,
      offer_id INTEGER NOT NULL UNIQUE REFERENCES buyer_offers(id) ON DELETE RESTRICT,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      final_price_per_quintal REAL NOT NULL CHECK (final_price_per_quintal > 0),
      quantity_kg REAL NOT NULL CHECK (quantity_kg > 0),
      total_amount_inr REAL NOT NULL CHECK (total_amount_inr > 0),
      pickup_or_delivery TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'completed', 'cancelled')),
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS market_price_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL,
      price_date TEXT NOT NULL,
      commodity_group TEXT NOT NULL,
      commodity TEXT NOT NULL,
      msp_rs_per_quintal REAL,
      modal_price_rs_per_quintal REAL,
      arrival_metric_tonnes REAL,
      price_unit TEXT NOT NULL,
      arrival_unit TEXT NOT NULL,
      source_report TEXT NOT NULL,
      ingested_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (report_date, price_date, commodity)
    );

    CREATE TABLE IF NOT EXISTS rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action_type TEXT NOT NULL CHECK (action_type IN ('registration', 'crop_listing', 'completed_sale', 'feedback')),
      reference_id INTEGER,
      points INTEGER NOT NULL CHECK (points > 0),
      badge_code TEXT,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      related_entity_type TEXT,
      related_entity_id INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_market_prices_commodity ON market_price_records (commodity, price_date DESC);
    CREATE INDEX IF NOT EXISTS idx_market_prices_group ON market_price_records (commodity_group);
    CREATE INDEX IF NOT EXISTS idx_crop_listings_farmer ON crop_listings (farmer_id, status);
    CREATE INDEX IF NOT EXISTS idx_buyer_offers_listing ON buyer_offers (listing_id, status);
    CREATE INDEX IF NOT EXISTS idx_buyer_offers_buyer ON buyer_offers (buyer_id, status);
    CREATE INDEX IF NOT EXISTS idx_sales_farmer ON sales (farmer_id);
    CREATE INDEX IF NOT EXISTS idx_sales_buyer ON sales (buyer_id);
    CREATE INDEX IF NOT EXISTS idx_rewards_user ON rewards (user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read);

    CREATE TABLE IF NOT EXISTS negotiation_counteroffers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offer_id INTEGER NOT NULL REFERENCES buyer_offers(id) ON DELETE CASCADE,
      listing_id INTEGER NOT NULL REFERENCES crop_listings(id) ON DELETE CASCADE,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      proposed_price_per_quintal REAL NOT NULL CHECK (proposed_price_per_quintal > 0),
      proposed_quantity_kg REAL NOT NULL CHECK (proposed_quantity_kg > 0),
      pickup_or_delivery TEXT NOT NULL CHECK (pickup_or_delivery IN ('farm_pickup', 'market_delivery', 'shared_transport')),
      message TEXT NOT NULL DEFAULT '',
      ai_suggested_price REAL,
      ai_rationale TEXT,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'buyer_accepted', 'buyer_rejected', 'buyer_countered', 'expired', 'cancelled')),
      buyer_response_price REAL,
      buyer_response_quantity_kg REAL,
      buyer_response_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      responded_at TEXT
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      version INTEGER NOT NULL DEFAULT 1,
      sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
      transaction_code TEXT NOT NULL,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      crop_name TEXT NOT NULL,
      quantity_kg REAL NOT NULL CHECK (quantity_kg > 0),
      unit_label TEXT NOT NULL DEFAULT 'kg',
      agreed_price_per_quintal REAL NOT NULL CHECK (agreed_price_per_quintal > 0),
      subtotal_inr REAL NOT NULL CHECK (subtotal_inr >= 0),
      additional_charges_inr REAL NOT NULL DEFAULT 0 CHECK (additional_charges_inr >= 0),
      final_payable_inr REAL NOT NULL CHECK (final_payable_inr >= 0),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed')),
      payment_reference TEXT,
      pdf_file_path TEXT NOT NULL,
      generated_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (sale_id, version)
    );

    CREATE TABLE IF NOT EXISTS transaction_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('farmer', 'buyer')),
      period_type TEXT NOT NULL CHECK (period_type IN ('daily', 'weekly', 'monthly', 'custom')),
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      total_transactions INTEGER NOT NULL DEFAULT 0,
      total_quantity_kg REAL NOT NULL DEFAULT 0,
      total_value_inr REAL NOT NULL DEFAULT 0,
      summary_json TEXT NOT NULL,
      pdf_file_path TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_role TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_counteroffers_listing ON negotiation_counteroffers (listing_id, status);
    CREATE INDEX IF NOT EXISTS idx_counteroffers_farmer ON negotiation_counteroffers (farmer_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_counteroffers_buyer ON negotiation_counteroffers (buyer_id, status);
    CREATE INDEX IF NOT EXISTS idx_invoices_sale ON invoices (sale_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_farmer ON invoices (farmer_id, generated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_invoices_buyer ON invoices (buyer_id, generated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_reports_user ON transaction_reports (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs (entity_type, entity_id);

    -- CropConnect AgriMart Marketplace Tables
    CREATE TABLE IF NOT EXISTS agrimart_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_kn TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      description_en TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agrimart_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      category_id INTEGER NOT NULL REFERENCES agrimart_categories(id) ON DELETE RESTRICT,
      name_en TEXT NOT NULL,
      name_kn TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      description_en TEXT NOT NULL DEFAULT '',
      description_kn TEXT NOT NULL DEFAULT '',
      description_hi TEXT NOT NULL DEFAULT '',
      unit_label TEXT NOT NULL DEFAULT '1 unit',
      original_price_inr REAL NOT NULL CHECK (original_price_inr > 0),
      sale_price_inr REAL NOT NULL CHECK (sale_price_inr > 0),
      max_redeemable_points INTEGER,
      stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
      rating REAL,
      rating_count INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0, 1)),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agrimart_marketplace_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      points_per_unit INTEGER NOT NULL DEFAULT 100 CHECK (points_per_unit > 0),
      discount_inr_per_unit REAL NOT NULL DEFAULT 10 CHECK (discount_inr_per_unit > 0),
      min_redeem_points INTEGER NOT NULL DEFAULT 100 CHECK (min_redeem_points >= 0),
      max_discount_percent REAL NOT NULL DEFAULT 50 CHECK (max_discount_percent >= 0 AND max_discount_percent <= 100),
      delivery_charge_inr REAL NOT NULL DEFAULT 40 CHECK (delivery_charge_inr >= 0),
      free_delivery_threshold_inr REAL NOT NULL DEFAULT 1000 CHECK (free_delivery_threshold_inr >= 0),
      cod_enabled INTEGER NOT NULL DEFAULT 1 CHECK (cod_enabled IN (0, 1)),
      admin_passcode_hash TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO agrimart_marketplace_settings (
      id, points_per_unit, discount_inr_per_unit, min_redeem_points,
      max_discount_percent, delivery_charge_inr, free_delivery_threshold_inr, cod_enabled
    ) VALUES (1, 100, 10, 100, 50, 40, 1000, 1);

    CREATE TABLE IF NOT EXISTS agrimart_cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES agrimart_products(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS agrimart_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      idempotency_key TEXT UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      subtotal_inr REAL NOT NULL CHECK (subtotal_inr >= 0),
      delivery_charges_inr REAL NOT NULL DEFAULT 0 CHECK (delivery_charges_inr >= 0),
      points_redeemed INTEGER NOT NULL DEFAULT 0 CHECK (points_redeemed >= 0),
      reward_discount_inr REAL NOT NULL DEFAULT 0 CHECK (reward_discount_inr >= 0),
      final_payable_inr REAL NOT NULL CHECK (final_payable_inr >= 0),
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'points_only')),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded')),
      order_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (order_status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
      recipient_name TEXT NOT NULL,
      recipient_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      village_or_city TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      pincode TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      cancelled_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      cancelled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS agrimart_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES agrimart_orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES agrimart_products(id) ON DELETE RESTRICT,
      product_name_en TEXT NOT NULL,
      product_name_kn TEXT NOT NULL,
      product_name_hi TEXT NOT NULL,
      unit_label TEXT NOT NULL,
      unit_price_inr REAL NOT NULL CHECK (unit_price_inr > 0),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      line_total_inr REAL NOT NULL CHECK (line_total_inr >= 0),
      image_url TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agrimart_reward_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_id INTEGER REFERENCES agrimart_orders(id) ON DELETE SET NULL,
      entry_type TEXT NOT NULL CHECK (entry_type IN ('redeemed', 'refunded')),
      points_delta INTEGER NOT NULL,
      discount_inr REAL NOT NULL DEFAULT 0,
      reference_code TEXT NOT NULL UNIQUE,
      idempotency_key TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_agrimart_products_category ON agrimart_products (category_id, is_active);
    CREATE INDEX IF NOT EXISTS idx_agrimart_cart_user ON agrimart_cart_items (user_id);
    CREATE INDEX IF NOT EXISTS idx_agrimart_orders_user ON agrimart_orders (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_agrimart_reward_tx_user ON agrimart_reward_transactions (user_id, created_at DESC);
  `);

  applyAdditiveColumnMigrations(db);
}

function getColumnNames(db: DatabaseSync, tableName: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return new Set(rows.map((r) => String(r.name)));
}

function applyAdditiveColumnMigrations(db: DatabaseSync): void {
  const userCols = getColumnNames(db, 'users');
  if (!userCols.has('is_admin')) {
    db.exec('ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1))');
  }

  const offerCols = getColumnNames(db, 'buyer_offers');
  if (!offerCols.has('additional_charges_inr')) {
    db.exec('ALTER TABLE buyer_offers ADD COLUMN additional_charges_inr REAL');
  }
  if (!offerCols.has('valid_until')) {
    db.exec('ALTER TABLE buyer_offers ADD COLUMN valid_until TEXT');
  }
  if (!offerCols.has('buyer_response_status')) {
    db.exec(
      "ALTER TABLE buyer_offers ADD COLUMN buyer_response_status TEXT NOT NULL DEFAULT 'submitted'"
    );
  }

  const saleCols = getColumnNames(db, 'sales');
  if (!saleCols.has('transaction_code')) {
    db.exec('ALTER TABLE sales ADD COLUMN transaction_code TEXT');
  }
  if (!saleCols.has('subtotal_inr')) {
    db.exec('ALTER TABLE sales ADD COLUMN subtotal_inr REAL');
  }
  if (!saleCols.has('additional_charges_inr')) {
    db.exec('ALTER TABLE sales ADD COLUMN additional_charges_inr REAL NOT NULL DEFAULT 0');
  }
  if (!saleCols.has('payment_status')) {
    db.exec("ALTER TABLE sales ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'pending'");
  }
  if (!saleCols.has('payment_reference')) {
    db.exec('ALTER TABLE sales ADD COLUMN payment_reference TEXT');
  }
  if (!saleCols.has('cancelled_at')) {
    db.exec('ALTER TABLE sales ADD COLUMN cancelled_at TEXT');
  }

  // Backfill transaction_code and subtotal_inr for any legacy sales rows
  const legacySales = db
    .prepare(
      'SELECT id, created_at, total_amount_inr, additional_charges_inr FROM sales WHERE transaction_code IS NULL OR subtotal_inr IS NULL'
    )
    .all() as Array<{
    id: number;
    created_at: string;
    total_amount_inr: number;
    additional_charges_inr: number | null;
  }>;

  for (const row of legacySales) {
    const dateDigits = String(row.created_at || new Date().toISOString())
      .slice(0, 10)
      .replace(/-/g, '');
    const txnCode = `CC-TXN-${dateDigits}-${String(row.id).padStart(4, '0')}`;
    const charges = Number(row.additional_charges_inr ?? 0);
    const subtotal = Math.max(0, Math.round((Number(row.total_amount_inr) - charges) * 100) / 100);
    db.prepare(
      'UPDATE sales SET transaction_code = COALESCE(transaction_code, ?), subtotal_inr = COALESCE(subtotal_inr, ?) WHERE id = ?'
    ).run(txnCode, subtotal, row.id);
  }

  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_transaction_code ON sales (transaction_code) WHERE transaction_code IS NOT NULL'
  );
}
