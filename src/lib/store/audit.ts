import "server-only";

import { desc } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { auditLog } from "@/db/schema";
import {
  appendAudit as appendLocalAudit,
  readAudit as readLocalAudit,
  type AuditEntry,
} from "./local";

export type { AuditEntry };

export async function appendAudit(
  entries: Omit<AuditEntry, "id" | "occurredAt">[],
) {
  if (!isDatabaseConfigured()) {
    await appendLocalAudit(entries);
    return;
  }
  if (entries.length === 0) return;

  const db = getDb()!;
  await db.insert(auditLog).values(
    entries.map((entry) => ({
      actorEmail: entry.actor,
      action: entry.action,
      transactionId: entry.transactionId,
      before: entry.before ?? null,
      after: entry.after ?? null,
    })),
  );
}

export async function readAudit(limit = 200): Promise<AuditEntry[]> {
  if (!isDatabaseConfigured()) return readLocalAudit();

  const db = getDb()!;
  const rows = await db
    .select()
    .from(auditLog)
    .orderBy(desc(auditLog.occurredAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    occurredAt: row.occurredAt.toISOString(),
    actor: row.actorEmail,
    action: row.action as AuditEntry["action"],
    transactionId: row.transactionId,
    before: row.before ?? undefined,
    after: row.after ?? undefined,
  }));
}
