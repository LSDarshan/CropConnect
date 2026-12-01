import type { DatabaseSync } from 'node:sqlite';
import type { UserRole } from '../../../shared/types.ts';

export function recordAuditLog(
  db: DatabaseSync,
  input: {
    actorUserId?: number | null;
    actorRole?: UserRole | 'admin' | 'system' | null;
    action: string;
    entityType: string;
    entityId?: number | null;
    details?: Record<string, unknown>;
  }
): void {
  db.prepare(
    `
    INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, details_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `
  ).run(
    input.actorUserId ?? null,
    input.actorRole ?? null,
    input.action,
    input.entityType,
    input.entityId ?? null,
    JSON.stringify(input.details ?? {})
  );
}
