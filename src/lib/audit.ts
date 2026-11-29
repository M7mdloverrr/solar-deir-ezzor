import { db } from "./db";

export async function audit(userId: string | null, action: string, entity: string, entityId?: string | null, details?: unknown, financial = false) {
  await db.auditLog.create({
    data: { userId, action, entity, entityId: entityId ?? null, details: details === undefined ? null : JSON.stringify(details), financial },
  });
}

export async function notify(opts: { userId?: string | null; audience?: "admins"; type: string; params?: Record<string, string | number>; link?: string }) {
  await db.notification.create({
    data: { userId: opts.userId ?? null, audience: opts.audience ?? null, type: opts.type, params: JSON.stringify(opts.params ?? {}), link: opts.link ?? null },
  });
}
