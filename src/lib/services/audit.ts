import type { Tx } from "../../db/client";
import { auditLog } from "../../db/schema";
import type { Actor } from "../actor";

export async function audit(tx: Tx, actor: Pick<Actor, "profileId" | "name"> | null, action: string,
  entry: { eventId?: string | null; subject?: string; detail?: Record<string, unknown> } = {}) {
  await tx.insert(auditLog).values({
    actorId: actor?.profileId ?? null, actorName: actor?.name || (actor ? "unnamed" : "system"),
    eventId: entry.eventId ?? null, action, subject: entry.subject ?? "", detail: entry.detail ?? {},
  });
}
