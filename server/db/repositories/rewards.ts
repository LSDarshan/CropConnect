import type { DatabaseSync } from 'node:sqlite';
import type {
  AgriMartRewardTransaction,
  RewardActionType,
  RewardEntry,
  RewardsSummary,
} from '../../../shared/types.ts';
import { calculateEquivalentDiscountInr } from '../../agrimart/redemption.ts';

export const REWARD_POINTS: Record<RewardActionType, number> = {
  registration: 50,
  crop_listing: 30,
  completed_sale: 100,
  feedback: 20,
};

const ALL_BADGES = [
  { code: 'welcome_farmer', actionType: 'registration' as RewardActionType },
  { code: 'first_listing', actionType: 'crop_listing' as RewardActionType },
  { code: 'direct_seller', actionType: 'completed_sale' as RewardActionType },
  { code: 'community_voice', actionType: 'feedback' as RewardActionType },
];

interface RawRewardRow {
  id: number;
  user_id: number;
  action_type: RewardActionType;
  reference_id: number | null;
  points: number;
  badge_code: string | null;
  description: string;
  created_at: string;
}

interface RawLedgerRow {
  id: number;
  order_id: number | null;
  order_number: string | null;
  entry_type: 'redeemed' | 'refunded';
  points_delta: number;
  discount_inr: number;
  reference_code: string;
  description: string;
  created_at: string;
}

function mapReward(row: RawRewardRow): RewardEntry {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    actionType: row.action_type,
    referenceId: row.reference_id === null ? null : Number(row.reference_id),
    points: Number(row.points),
    badgeCode: row.badge_code ? String(row.badge_code) : null,
    description: String(row.description),
    createdAt: String(row.created_at),
  };
}

export function getFarmerRewardBalanceBreakdown(
  db: DatabaseSync,
  userId: number
): {
  earnedPoints: number;
  redeemedPoints: number;
  refundedPoints: number;
  availablePoints: number;
} {
  const earnedRow = db
    .prepare('SELECT COALESCE(SUM(points), 0) AS total_earned FROM rewards WHERE user_id = ?')
    .get(userId) as { total_earned: number };

  let redeemedPoints = 0;
  let refundedPoints = 0;

  try {
    const ledgerRow = db
      .prepare(
        `
        SELECT
          COALESCE(SUM(CASE WHEN entry_type = 'redeemed' THEN ABS(points_delta) ELSE 0 END), 0) AS redeemed_points,
          COALESCE(SUM(CASE WHEN entry_type = 'refunded' THEN points_delta ELSE 0 END), 0) AS refunded_points
        FROM agrimart_reward_transactions
        WHERE user_id = ?
      `
      )
      .get(userId) as { redeemed_points: number; refunded_points: number };
    redeemedPoints = Number(ledgerRow.redeemed_points ?? 0);
    refundedPoints = Number(ledgerRow.refunded_points ?? 0);
  } catch {
    // Table may not exist in isolated unit tests that don't initialize full schema
  }

  const earnedPoints = Number(earnedRow.total_earned ?? 0);
  const availablePoints = Math.max(0, earnedPoints - redeemedPoints + refundedPoints);

  return {
    earnedPoints,
    redeemedPoints,
    refundedPoints,
    availablePoints,
  };
}

export function listUnifiedRewardTransactions(
  db: DatabaseSync,
  userId: number,
  limit = 40
): AgriMartRewardTransaction[] {
  const earnedRows = db
    .prepare(
      `
      SELECT id, action_type, reference_id, points, description, created_at
      FROM rewards
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `
    )
    .all(userId, limit) as unknown as RawRewardRow[];

  let ledgerRows: RawLedgerRow[] = [];
  try {
    ledgerRows = db
      .prepare(
        `
        SELECT
          t.id,
          t.order_id,
          o.order_number,
          t.entry_type,
          t.points_delta,
          t.discount_inr,
          t.reference_code,
          t.description,
          t.created_at
        FROM agrimart_reward_transactions t
        LEFT JOIN agrimart_orders o ON o.id = t.order_id
        WHERE t.user_id = ?
        ORDER BY t.created_at DESC, t.id DESC
        LIMIT ?
      `
      )
      .all(userId, limit) as unknown as RawLedgerRow[];
  } catch {
    ledgerRows = [];
  }

  const earnedEntries: AgriMartRewardTransaction[] = earnedRows.map((row) => ({
    id: `earn-${row.id}`,
    entryType: 'earned',
    pointsDelta: Number(row.points),
    discountInr: 0,
    orderId: null,
    orderNumber: null,
    referenceCode: `CC-EARN-${String(row.id).padStart(4, '0')}`,
    description: String(row.description),
    createdAt: String(row.created_at),
  }));

  const ledgerEntries: AgriMartRewardTransaction[] = ledgerRows.map((row) => ({
    id: `mart-${row.id}`,
    entryType: row.entry_type,
    pointsDelta: Number(row.points_delta),
    discountInr: Number(row.discount_inr ?? 0),
    orderId: row.order_id === null ? null : Number(row.order_id),
    orderNumber: row.order_number ? String(row.order_number) : null,
    referenceCode: String(row.reference_code),
    description: String(row.description),
    createdAt: String(row.created_at),
  }));

  return [...earnedEntries, ...ledgerEntries]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export function awardRewardPoints(
  db: DatabaseSync,
  input: {
    userId: number;
    actionType: RewardActionType;
    referenceId?: number | null;
    description: string;
  }
): RewardEntry {
  const points = REWARD_POINTS[input.actionType];

  // Determine badge code if this is the user's first time completing this action type
  const matchingBadge = ALL_BADGES.find((b) => b.actionType === input.actionType);
  let badgeCode: string | null = null;
  if (matchingBadge) {
    const existing = db
      .prepare('SELECT id FROM rewards WHERE user_id = ? AND badge_code = ? LIMIT 1')
      .get(input.userId, matchingBadge.code);
    if (!existing) {
      badgeCode = matchingBadge.code;
    }
  }

  const result = db
    .prepare(
      `
      INSERT INTO rewards (user_id, action_type, reference_id, points, badge_code, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      input.userId,
      input.actionType,
      input.referenceId ?? null,
      points,
      badgeCode,
      input.description
    );

  const row = db
    .prepare('SELECT * FROM rewards WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as RawRewardRow;

  return mapReward(row);
}

export function getRewardsSummary(db: DatabaseSync, userId: number): RewardsSummary {
  const balance = getFarmerRewardBalanceBreakdown(db, userId);

  let pointsPerUnit = 100;
  let discountInrPerUnit = 10;
  try {
    const settingsRow = db
      .prepare(
        'SELECT points_per_unit, discount_inr_per_unit FROM agrimart_marketplace_settings WHERE id = 1'
      )
      .get() as { points_per_unit: number; discount_inr_per_unit: number } | undefined;
    if (settingsRow) {
      pointsPerUnit = Number(settingsRow.points_per_unit);
      discountInrPerUnit = Number(settingsRow.discount_inr_per_unit);
    }
  } catch {
    // Fallback to defaults if settings table is unavailable
  }

  const recentRows = db
    .prepare(
      `
      SELECT *
      FROM rewards
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT 25
    `
    )
    .all(userId) as unknown as RawRewardRow[];

  const earnedBadges = db
    .prepare(
      `
      SELECT badge_code, MIN(created_at) AS earned_at
      FROM rewards
      WHERE user_id = ? AND badge_code IS NOT NULL
      GROUP BY badge_code
    `
    )
    .all(userId) as Array<{ badge_code: string; earned_at: string }>;

  const earnedMap = new Map(earnedBadges.map((b) => [b.badge_code, String(b.earned_at)]));

  return {
    totalPoints: balance.availablePoints,
    earnedPoints: balance.earnedPoints,
    redeemedPoints: balance.redeemedPoints,
    refundedPoints: balance.refundedPoints,
    equivalentDiscountInr: calculateEquivalentDiscountInr(balance.availablePoints, {
      pointsPerUnit,
      discountInrPerUnit,
    }),
    badges: ALL_BADGES.map((b) => ({
      code: b.code,
      unlocked: earnedMap.has(b.code),
      earnedAt: earnedMap.get(b.code) ?? null,
    })),
    recentRewards: recentRows.map(mapReward),
    recentWalletTransactions: listUnifiedRewardTransactions(db, userId, 30),
  };
}
