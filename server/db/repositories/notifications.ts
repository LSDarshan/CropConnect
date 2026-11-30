import type { DatabaseSync } from 'node:sqlite';
import type { AppNotification } from '../../../shared/types.ts';

interface RawNotificationRow {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  related_entity_type: string | null;
  related_entity_id: number | null;
  is_read: number;
  created_at: string;
}

function mapNotification(row: RawNotificationRow): AppNotification {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    type: String(row.type),
    title: String(row.title),
    message: String(row.message),
    relatedEntityType: row.related_entity_type ? String(row.related_entity_type) : null,
    relatedEntityId: row.related_entity_id === null ? null : Number(row.related_entity_id),
    isRead: Number(row.is_read) === 1,
    createdAt: String(row.created_at),
  };
}

export function createNotification(
  db: DatabaseSync,
  input: {
    userId: number;
    type: string;
    title: string;
    message: string;
    relatedEntityType?: string | null;
    relatedEntityId?: number | null;
  }
): AppNotification {
  const result = db
    .prepare(
      `
      INSERT INTO notifications (
        user_id, type, title, message, related_entity_type, related_entity_id
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      input.userId,
      input.type,
      input.title,
      input.message,
      input.relatedEntityType ?? null,
      input.relatedEntityId ?? null
    );

  const row = db
    .prepare('SELECT * FROM notifications WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as RawNotificationRow;

  return mapNotification(row);
}

export function listUserNotifications(db: DatabaseSync, userId: number, limit = 30): AppNotification[] {
  const rows = db
    .prepare(
      `
      SELECT *
      FROM notifications
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `
    )
    .all(userId, limit) as unknown as RawNotificationRow[];

  return rows.map(mapNotification);
}

export function markNotificationRead(
  db: DatabaseSync,
  userId: number,
  notificationId: number
): boolean {
  const res = db
    .prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
    .run(notificationId, userId);
  return Number(res.changes) > 0;
}

export function markAllNotificationsRead(db: DatabaseSync, userId: number): number {
  const res = db
    .prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0')
    .run(userId);
  return Number(res.changes);
}
