import type { DatabaseSync } from 'node:sqlite';
import type { RewardActionType, RewardEntry, RewardsSummary } from '../../../shared/types.ts';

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
  const totalRow = db
    .prepare('SELECT COALESCE(SUM(points), 0) AS total_points FROM rewards WHERE user_id = ?')
    .get(userId) as { total_points: number };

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
    totalPoints: Number(totalRow.total_points),
    badges: ALL_BADGES.map((b) => ({
      code: b.code,
      unlocked: earnedMap.has(b.code),
      earnedAt: earnedMap.get(b.code) ?? null,
    })),
    recentRewards: recentRows.map(mapReward),
  };
}
