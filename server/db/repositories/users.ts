import type { DatabaseSync } from 'node:sqlite';
import type { AuthUser, LanguageCode, UserRole } from '../../../shared/types.ts';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../../auth/password.ts';
import { awardRewardPoints } from './rewards.ts';
import { createNotification } from './notifications.ts';

interface RawUserRow {
  id: number;
  full_name: string;
  phone: string | null;
  email: string | null;
  password_hash: string;
  role: UserRole;
  is_admin: number;
  preferred_language: LanguageCode;
}

export function getAuthUserById(db: DatabaseSync, userId: number): AuthUser | null {
  const row = db
    .prepare(
      `SELECT id, full_name, phone, email, role, is_admin, preferred_language FROM users WHERE id = ?`
    )
    .get(userId) as unknown as Omit<RawUserRow, 'password_hash'> | undefined;

  if (!row) return null;

  const user: AuthUser = {
    id: Number(row.id),
    fullName: String(row.full_name),
    phone: row.phone ? String(row.phone) : null,
    email: row.email ? String(row.email) : null,
    role: row.role,
    isAdmin: Number(row.is_admin ?? 0) === 1,
    preferredLanguage: row.preferred_language,
  };

  if (row.role === 'farmer') {
    const fp = db
      .prepare('SELECT village, district, state, farm_size_acres, primary_crops FROM farmer_profiles WHERE user_id = ?')
      .get(user.id) as
      | {
          village: string;
          district: string;
          state: string;
          farm_size_acres: number | null;
          primary_crops: string;
        }
      | undefined;
    if (fp) {
      user.farmerProfile = {
        village: String(fp.village),
        district: String(fp.district),
        state: String(fp.state),
        farmSizeAcres: fp.farm_size_acres === null ? null : Number(fp.farm_size_acres),
        primaryCrops: String(fp.primary_crops),
      };
    }
  } else {
    const bp = db
      .prepare('SELECT business_name, business_type, city, district, state, verified FROM buyer_profiles WHERE user_id = ?')
      .get(user.id) as
      | {
          business_name: string;
          business_type: string;
          city: string;
          district: string;
          state: string;
          verified: number;
        }
      | undefined;
    if (bp) {
      user.buyerProfile = {
        businessName: String(bp.business_name),
        businessType: String(bp.business_type),
        city: String(bp.city),
        district: String(bp.district),
        state: String(bp.state),
        verified: Number(bp.verified) === 1,
      };
    }
  }

  return user;
}

export function createSession(db: DatabaseSync, userId: number): string {
  const { rawToken, tokenHash } = generateSessionToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
    userId,
    tokenHash,
    expiresAt
  );
  return rawToken;
}

export function getUserBySessionToken(db: DatabaseSync, rawToken: string): AuthUser | null {
  const tokenHash = hashSessionToken(rawToken);
  const row = db
    .prepare(
      `
      SELECT user_id, expires_at
      FROM sessions
      WHERE token_hash = ?
      LIMIT 1
    `
    )
    .get(tokenHash) as { user_id: number; expires_at: string } | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return getAuthUserById(db, Number(row.user_id));
}

export function deleteSession(db: DatabaseSync, rawToken: string): void {
  const tokenHash = hashSessionToken(rawToken);
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function registerUser(
  db: DatabaseSync,
  input: {
    fullName: string;
    phone?: string;
    email?: string;
    password: string;
    role: UserRole;
    preferredLanguage?: LanguageCode;
    village?: string;
    district?: string;
    businessName?: string;
    businessType?: string;
    city?: string;
  }
): { user: AuthUser; token: string } {
  const fullName = input.fullName.trim();
  const phone = input.phone?.trim() || null;
  const email = input.email?.trim().toLowerCase() || null;
  const preferredLanguage: LanguageCode = input.preferredLanguage ?? 'kn-IN';

  if (!fullName) throw new Error('Full name is required.');
  if (!phone && !email) throw new Error('Please enter a phone number or email address.');
  if (!input.password || input.password.length < 4) {
    throw new Error('Password must be at least 4 characters long.');
  }

  if (email) {
    const exists = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
    if (exists) throw new Error('An account with this email already exists.');
  }
  if (phone) {
    const exists = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
    if (exists) throw new Error('An account with this phone number already exists.');
  }

  const passwordHash = hashPassword(input.password);

  db.exec('BEGIN');
  let newUserId = 0;
  try {
    const res = db
      .prepare(
        `
        INSERT INTO users (full_name, phone, email, password_hash, role, preferred_language)
        VALUES (?, ?, ?, ?, ?, ?)
      `
      )
      .run(fullName, phone, email, passwordHash, input.role, preferredLanguage);

    newUserId = Number(res.lastInsertRowid);

    if (input.role === 'farmer') {
      db.prepare(
        `
        INSERT INTO farmer_profiles (user_id, village, district, state)
        VALUES (?, ?, ?, 'Karnataka')
      `
      ).run(newUserId, (input.village ?? '').trim(), (input.district ?? '').trim());

      awardRewardPoints(db, {
        userId: newUserId,
        actionType: 'registration',
        referenceId: newUserId,
        description: 'Completed CropConnect farmer registration',
      });

      createNotification(db, {
        userId: newUserId,
        type: 'reward',
        title: 'Welcome to CropConnect!',
        message: 'You earned 50 reward points for joining CropConnect.',
        relatedEntityType: 'user',
        relatedEntityId: newUserId,
      });
    } else {
      const bizName = (input.businessName ?? fullName).trim() || fullName;
      db.prepare(
        `
        INSERT INTO buyer_profiles (user_id, business_name, business_type, city, district, state, verified)
        VALUES (?, ?, ?, ?, ?, 'Karnataka', 1)
      `
      ).run(
        newUserId,
        bizName,
        (input.businessType ?? 'Wholesale Buyer').trim(),
        (input.city ?? '').trim(),
        (input.district ?? input.city ?? '').trim()
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const user = getAuthUserById(db, newUserId)!;
  const token = createSession(db, newUserId);
  return { user, token };
}

export function loginUser(
  db: DatabaseSync,
  identifier: string,
  password: string
): { user: AuthUser; token: string } {
  const cleaned = identifier.trim();
  if (!cleaned || !password) {
    throw new Error('Please enter your phone or email and password.');
  }

  const row = db
    .prepare(
      `
      SELECT id, password_hash
      FROM users
      WHERE LOWER(email) = LOWER(?) OR phone = ?
      LIMIT 1
    `
    )
    .get(cleaned, cleaned) as { id: number; password_hash: string } | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new Error('Invalid login details. Please check your email/phone and password.');
  }

  const user = getAuthUserById(db, Number(row.id))!;
  const token = createSession(db, user.id);
  return { user, token };
}

export function updateUserLanguage(
  db: DatabaseSync,
  userId: number,
  language: LanguageCode
): AuthUser | null {
  db.prepare(
    `UPDATE users SET preferred_language = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(language, userId);
  return getAuthUserById(db, userId);
}

/**
 * Seeds deterministic starter accounts and marketplace activity only if the users table is empty,
 * so the marketplace and two-buyer bidding flow work immediately on first launch.
 */
export function seedInitialMarketplaceData(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
  if (Number(existing.cnt) > 0) {
    ensureDemoThirdBuyer(db);
    return;
  }

  const farmer = registerUser(db, {
    fullName: 'Ramesh Gowda',
    phone: '9845011111',
    email: 'farmer@cropconnect.in',
    password: 'password123',
    role: 'farmer',
    preferredLanguage: 'kn-IN',
    village: 'Nanjangud',
    district: 'Mysuru',
  }).user;

  const buyer1 = registerUser(db, {
    fullName: 'Anitha Rao',
    phone: '9845022222',
    email: 'buyer1@cropconnect.in',
    password: 'password123',
    role: 'buyer',
    preferredLanguage: 'en-IN',
    businessName: 'Anitha Fresh Traders',
    businessType: 'APMC Wholesale Buyer',
    city: 'Mysuru',
    district: 'Mysuru',
  }).user;

  const buyer2 = registerUser(db, {
    fullName: 'Prakash Shetty',
    phone: '9845033333',
    email: 'buyer2@cropconnect.in',
    password: 'password123',
    role: 'buyer',
    preferredLanguage: 'en-IN',
    businessName: 'Kaveri Agro Mart',
    businessType: 'Direct Retail Aggregator',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
  }).user;

  // Seed two open crop listings for Ramesh Gowda with competing offers
  const ragiRes = db
    .prepare(
      `
      INSERT INTO crop_listings (
        farmer_id, crop_name, commodity_match, quantity_kg, quantity_display,
        location, expected_price_per_quintal, description, status
      )
      VALUES (?, 'Ragi', 'Ragi(Finger Millet)', 800, '800 kg (8 quintals)', 'Mandya, Karnataka', 3900, 'Clean sun-dried finger millet harvested this week.', 'open')
    `
    )
    .run(farmer.id);
  const ragiListingId = Number(ragiRes.lastInsertRowid);

  const onionRes = db
    .prepare(
      `
      INSERT INTO crop_listings (
        farmer_id, crop_name, commodity_match, quantity_kg, quantity_display,
        location, expected_price_per_quintal, description, status
      )
      VALUES (?, 'Onion', 'Onion', 600, '600 kg (6 quintals)', 'Mysuru, Karnataka', 2800, 'Medium red onions graded in 50 kg mesh bags.', 'open')
    `
    )
    .run(farmer.id);
  const onionListingId = Number(onionRes.lastInsertRowid);

  awardRewardPoints(db, {
    userId: farmer.id,
    actionType: 'crop_listing',
    referenceId: ragiListingId,
    description: 'Published Ragi crop listing',
  });

  awardRewardPoints(db, {
    userId: farmer.id,
    actionType: 'crop_listing',
    referenceId: onionListingId,
    description: 'Published Onion crop listing',
  });

  awardRewardPoints(db, {
    userId: farmer.id,
    actionType: 'feedback',
    referenceId: farmer.id,
    description: 'Shared starter farmer feedback',
  });

  // Two competing offers on Ragi so farmer can immediately compare offers
  db.prepare(
    `
    INSERT INTO buyer_offers (
      listing_id, buyer_id, offered_price_per_quintal, quantity_kg,
      pickup_or_delivery, delivery_notes, status
    )
    VALUES
      (?, ?, 3750, 800, 'farm_pickup', 'Direct farm pickup within 24 hours, immediate UPI/cash payment.', 'pending'),
      (?, ?, 3950, 800, 'market_delivery', 'Drop at Mysuru collection hub, weighing on digital scale.', 'pending'),
      (?, ?, 2750, 600, 'farm_pickup', 'Vehicle pickup from Mysuru farm gate tomorrow morning.', 'pending')
  `
  ).run(ragiListingId, buyer1.id, ragiListingId, buyer2.id, onionListingId, buyer1.id);

  createNotification(db, {
    userId: farmer.id,
    type: 'new_offer',
    title: '2 Buyer Offers on Ragi',
    message: 'Anitha Fresh Traders (₹3,750/qtl) and Kaveri Agro Mart (₹3,950/qtl) submitted offers for your Ragi.',
    relatedEntityType: 'listing',
    relatedEntityId: ragiListingId,
  });

  ensureDemoThirdBuyer(db);
}

export function ensureDemoThirdBuyer(db: DatabaseSync): void {
  const existing = db
    .prepare("SELECT id FROM users WHERE LOWER(email) = 'buyer3@cropconnect.in' LIMIT 1")
    .get();
  if (existing) return;

  registerUser(db, {
    fullName: 'Vijay Kumar',
    phone: '9845044444',
    email: 'buyer3@cropconnect.in',
    password: 'password123',
    role: 'buyer',
    preferredLanguage: 'en-IN',
    businessName: 'Deccan Fresh Produce',
    businessType: 'Regional Farm Aggregator',
    city: 'Hubballi',
    district: 'Dharwad',
  });
}
