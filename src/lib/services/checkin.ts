import { and, eq, isNull, sql } from "drizzle-orm";
import { asActor, asSystem } from "../../db/client";
import { applications, checkInConflicts, checkIns, events, mealChecks, meals, registrations, tickets } from "../../db/schema";
import { type Actor, isStaff, mustBeStaff, mustHaveRole } from "../actor";
import { UserError } from "../errors";
import { moveApplication } from "./applications";
import { audit } from "./audit";
import { lockEvent } from "./registrations";

export interface DoorPerson { ticketId: string; codeHash: string; name: string; kind: string; checkedInAt: string | null }
export interface Scan { clientId: string; codeHash: string; at: string; device?: string; mealId?: string | null }
export type ScanResult = { clientId: string; result: "ok" | "repeat" | "already" | "unknown" | "closed"; name?: string };

export async function doorData(actor: Actor, eventId: string) {
  mustHaveRole(actor, eventId, "volunteer");
  return asActor(actor, async (tx) => {
    const [e] = await tx.select({ title: events.title, status: events.status, endsAt: events.endsAt }).from(events).where(eq(events.id, eventId));
    const rows = await tx.execute<{ ticket_id: string; code_hash: string; name: string; kind: string; checked_in_at: string | null }>(sql`select * from app.door_list(${eventId})`);
    const mealRows = await tx.select().from(meals).where(eq(meals.eventId, eventId)).orderBy(meals.servedAt);
    const served = await tx.select({ mealId: mealChecks.mealId, ticketId: mealChecks.ticketId }).from(mealChecks).where(eq(mealChecks.eventId, eventId));
    const over = !e || ["ended", "archived", "cancelled"].includes(e.status);
    return {
      title: e?.title ?? "", over, endsAt: e?.endsAt.toISOString() ?? null,
      people: over ? [] : rows.map((r): DoorPerson => ({ ticketId: r.ticket_id, codeHash: r.code_hash, name: r.name, kind: r.kind, checkedInAt: r.checked_in_at ? new Date(r.checked_in_at).toISOString() : null })),
      meals: mealRows.map((m) => ({ id: m.id, name: m.name, servedAt: m.servedAt.toISOString() })),
      served: over ? [] : served,
    };
  });
}
export type DoorData = Awaited<ReturnType<typeof doorData>>;

/** Accepts scans queued on a phone. Sending the same queue twice changes nothing; two phones scanning one ticket is flagged. */
export async function syncScans(actor: Actor, eventId: string, scans: Scan[]): Promise<ScanResult[]> {
  mustHaveRole(actor, eventId, "volunteer");
  const out: ScanResult[] = [];
  for (const s of scans) out.push(await asSystem(async (tx): Promise<ScanResult> => {
    const scannedAt = new Date(Math.min(Date.parse(s.at) || Date.now(), Date.now()));
    const [t] = await tx.select().from(tickets).where(and(eq(tickets.eventId, eventId), eq(tickets.codeHash, s.codeHash), isNull(tickets.voidedAt)));
    const flag = (reason: string) => tx.insert(checkInConflicts).values({ eventId, ticketId: t?.id ?? null, clientId: s.clientId, reason, device: s.device ?? null, scannedAt }).onConflictDoNothing();
    if (!t) { await flag("unknown or cancelled ticket"); return { clientId: s.clientId, result: "unknown" }; }
    if (s.mealId) {
      const [ok] = await tx.insert(mealChecks).values({ eventId, mealId: s.mealId, ticketId: t.id, clientId: s.clientId, scannedAt }).onConflictDoNothing().returning();
      if (ok) return { clientId: s.clientId, result: "ok" };
      const [same] = await tx.select().from(mealChecks).where(eq(mealChecks.clientId, s.clientId));
      return { clientId: s.clientId, result: same ? "repeat" : "already" };
    }
    const [ok] = await tx.insert(checkIns).values({ eventId, ticketId: t.id, clientId: s.clientId, scannedAt, device: s.device ?? null, byProfileId: actor.profileId }).onConflictDoNothing().returning();
    if (!ok) {
      const [same] = await tx.select().from(checkIns).where(eq(checkIns.clientId, s.clientId));
      if (same) return { clientId: s.clientId, result: "repeat" };
      await flag("ticket was already checked in on another device");
      return { clientId: s.clientId, result: "already" };
    }
    await tx.update(registrations).set({ status: "checked_in", updatedAt: new Date() }).where(eq(registrations.id, t.registrationId));
    const [a] = await tx.select().from(applications).where(and(eq(applications.eventId, eventId), eq(applications.profileId, t.profileId), eq(applications.status, "confirmed")));
    if (a) await moveApplication(tx, a.id, "checked_in", null, "scanned at the door");
    return { clientId: s.clientId, result: "ok" };
  }));
  return out;
}

export async function resolveConflict(actor: Actor, eventId: string, id: string) {
  if (!isStaff(actor, eventId)) return;
  await asSystem((tx) => tx.update(checkInConflicts).set({ resolvedAt: new Date() }).where(and(eq(checkInConflicts.id, id), eq(checkInConflicts.eventId, eventId))));
}

/** After the event: everyone confirmed who never arrived is a no-show, and it counts towards their next RSVP. */
export async function closeAttendance(eventId: string): Promise<number> {
  return asSystem(async (tx) => {
    await lockEvent(tx, eventId);
    const missing = await tx.update(registrations).set({ status: "no_show" }).where(and(eq(registrations.eventId, eventId), eq(registrations.status, "confirmed"))).returning();
    for (const r of missing) {
      await tx.execute(sql`update profiles set no_show_count = no_show_count + 1 where id = ${r.profileId}`);
      const [a] = await tx.select().from(applications).where(and(eq(applications.eventId, eventId), eq(applications.profileId, r.profileId), eq(applications.status, "confirmed")));
      if (a) await moveApplication(tx, a.id, "no_show", null, "did not check in");
    }
    return missing.length;
  });
}

/** The door missed somebody who was there. Puts their record, their deposit and their certificate right. */
export async function correctAttendance(actor: Actor, eventId: string, registrationId: string) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    await lockEvent(tx, eventId);
    const [r] = await tx.update(registrations).set({ status: "checked_in", updatedAt: new Date() }).where(and(eq(registrations.id, registrationId), eq(registrations.eventId, eventId), eq(registrations.status, "no_show"))).returning();
    if (!r) throw new UserError("Only somebody marked as missed can be corrected.");
    await tx.execute(sql`update profiles set no_show_count = greatest(no_show_count - 1, 0) where id = ${r.profileId}`);
    const [a] = await tx.select().from(applications).where(and(eq(applications.eventId, eventId), eq(applications.profileId, r.profileId), eq(applications.status, "no_show")));
    if (a) await moveApplication(tx, a.id, "checked_in", actor, "attendance corrected");
    await audit(tx, actor, "attendance.corrected", { eventId, subject: r.profileId });
  });
}
