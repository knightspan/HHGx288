import { and, eq, inArray, sql } from "drizzle-orm";
import { asSystem, type Tx } from "../../db/client";
import { announcements, applications, budgetLines, crewShifts, emailTemplates, eventRoles, events, faqs, goNoGoItems, meals, mentorSlots, payments, profiles, registrations, rooms, rubricCriteria, sessions, tracks } from "../../db/schema";
import { type Actor, isAdmin, isAnyStaff, mustBeStaff } from "../actor";
import { EVENT_MOVES, type EventStatus, type EventType } from "../domain/event-state";
import { eventSettings, settingsFor } from "../event-settings";
import { NotAllowed, UserError } from "../errors";
import { day } from "../time";
import { slugify } from "../tokens";
import { audit } from "./audit";
import { closeAttendance } from "./checkin";
import { type EventRow, lockEvent, mailPerson } from "./registrations";

export const DEFAULT_RUBRIC = [
  { name: "Works live", hint: "It runs in front of you, on real input.", weight: 35, sort: 1 },
  { name: "Useful to someone", hint: "A named person would use it on Monday.", weight: 25, sort: 2 },
  { name: "Technical depth", hint: "The hard part was hard, and they did it.", weight: 25, sort: 3 },
  { name: "Craft", hint: "Care shows in the details.", weight: 15, sort: 4 },
];
export const GO_NO_GO = [
  { key: "sponsor_money", label: "Sponsor money committed" },
  { key: "safe_occupancy", label: "Safe overnight occupancy confirmed in writing" },
  { key: "application_count", label: "Enough strong applications" },
  { key: "network_test", label: "Network test passed with 50 devices in the basement" },
  { key: "operations_lead", label: "Operations lead named" },
];

export async function addDefaults(tx: Tx, eventId: string, type: EventType) {
  if (type !== "meetup") await tx.insert(rubricCriteria).values(DEFAULT_RUBRIC.map((r) => ({ eventId, ...r })));
  if (type === "house") await tx.insert(goNoGoItems).values(GO_NO_GO.map((g) => ({ eventId, ...g })));
}
export async function freeSlug(tx: Tx, base: string): Promise<string> {
  const slug = slugify(base);
  const taken = new Set((await tx.select({ s: events.slug }).from(events).where(sql`${events.slug} like ${slug + "%"}`)).map((r) => r.s));
  for (let i = 1; ; i++) { const s = i === 1 ? slug : `${slug}-${i}`; if (!taken.has(s)) return s; }
}

export async function createEvent(actor: Actor, v: { type: EventType; title: string; startsAt: Date; endsAt: Date; capacity: number }): Promise<EventRow> {
  if (!isAnyStaff(actor)) throw new NotAllowed();
  if (v.endsAt <= v.startsAt) throw new UserError("The event must end after it starts.", "endsAt");
  return asSystem(async (tx) => {
    const [e] = await tx.insert(events).values({ ...v, slug: await freeSlug(tx, `${v.title} ${day(v.startsAt)}`), settings: settingsFor(v.type), submissionsCloseAt: v.type === "meetup" ? null : v.endsAt }).returning();
    await addDefaults(tx, e!.id, v.type);
    if (!isAdmin(actor)) await tx.insert(eventRoles).values({ eventId: e!.id, profileId: actor.profileId!, role: "organiser" });
    await audit(tx, actor, "event.created", { eventId: e!.id, subject: v.title });
    return e!;
  });
}

/** Copies the programme, rules and crew plan to a new date. Never copies people, money or announcements. */
export async function duplicateEvent(actor: Actor, eventId: string, startsAt: Date, title: string): Promise<EventRow> {
  mustBeStaff(actor, eventId);
  return asSystem(async (tx) => {
    const src = await lockEvent(tx, eventId);
    const shift = startsAt.getTime() - src.startsAt.getTime();
    const move = <T extends Date | null>(d: T) => (d ? new Date(d.getTime() + shift) : null) as T;
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = src;
    const [e] = await tx.insert(events).values({
      ...rest, title, status: "draft", slug: await freeSlug(tx, `${title} ${day(startsAt)}`), startsAt, endsAt: move(src.endsAt), resultsPublishedAt: null,
      applyOpensAt: move(src.applyOpensAt), applyClosesAt: move(src.applyClosesAt), submissionsCloseAt: move(src.submissionsCloseAt),
    }).returning();
    const id = e!.id;
    const trackIds = new Map<string, string>();
    for (const t of await tx.select().from(tracks).where(eq(tracks.eventId, eventId))) {
      const [n] = await tx.insert(tracks).values({ eventId: id, name: t.name, description: t.description, sort: t.sort }).returning();
      trackIds.set(t.id, n!.id);
    }
    const strip = <T extends { id: string; eventId: string | null }>(r: T) => { const { id: _i, ...x } = r; return { ...x, eventId: id }; };
    for (const s of await tx.select().from(sessions).where(eq(sessions.eventId, eventId))) await tx.insert(sessions).values({ ...strip(s), startsAt: move(s.startsAt), endsAt: move(s.endsAt), trackId: s.trackId ? trackIds.get(s.trackId) ?? null : null });
    for (const s of await tx.select().from(crewShifts).where(eq(crewShifts.eventId, eventId))) await tx.insert(crewShifts).values({ ...strip(s), startsAt: move(s.startsAt), endsAt: move(s.endsAt) });
    for (const m of await tx.select().from(meals).where(eq(meals.eventId, eventId))) await tx.insert(meals).values({ ...strip(m), servedAt: move(m.servedAt) });
    for (const m of await tx.select().from(mentorSlots).where(eq(mentorSlots.eventId, eventId))) await tx.insert(mentorSlots).values({ ...strip(m), startsAt: move(m.startsAt) });
    for (const f of await tx.select().from(faqs).where(eq(faqs.eventId, eventId))) await tx.insert(faqs).values(strip(f));
    for (const r of await tx.select().from(rubricCriteria).where(eq(rubricCriteria.eventId, eventId))) await tx.insert(rubricCriteria).values(strip(r));
    for (const r of await tx.select().from(rooms).where(eq(rooms.eventId, eventId))) await tx.insert(rooms).values(strip(r));
    for (const t of await tx.select().from(emailTemplates).where(eq(emailTemplates.eventId, eventId))) await tx.insert(emailTemplates).values(strip(t));
    for (const b of await tx.select().from(budgetLines).where(eq(budgetLines.eventId, eventId))) await tx.insert(budgetLines).values({ ...strip(b), actualPaise: 0 });
    if (src.type === "house") await tx.insert(goNoGoItems).values(GO_NO_GO.map((g) => ({ eventId: id, ...g })));
    if (!isAdmin(actor)) await tx.insert(eventRoles).values({ eventId: id, profileId: actor.profileId!, role: "organiser" });
    await audit(tx, actor, "event.duplicated", { eventId: id, subject: title, detail: { from: eventId } });
    return e!;
  });
}

export type EventEdit = Partial<Pick<EventRow, "title" | "tagline" | "pitch" | "startsAt" | "endsAt" | "applyOpensAt" | "applyClosesAt" | "submissionsCloseAt" | "venueName" | "venueAddress" | "capacity" | "depositPaise" | "budgetTargetPaise" | "slug">> & { settings?: unknown };
export async function updateEvent(actor: Actor, eventId: string, v: EventEdit) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    const next = { ...e, ...v };
    if (next.endsAt <= next.startsAt) throw new UserError("The event must end after it starts.", "endsAt");
    if (v.slug && v.slug !== e.slug && (await tx.select().from(events).where(eq(events.slug, v.slug))).length) throw new UserError("Another event already uses this address.", "slug");
    const settings = v.settings ? eventSettings.parse({ ...e.settings, ...(v.settings as object) }) : e.settings;
    await tx.update(events).set({ ...v, settings, updatedAt: new Date() }).where(eq(events.id, eventId));
    await audit(tx, actor, "event.updated", { eventId, detail: { fields: Object.keys(v) } });
  });
}

export async function setEventStatus(actor: Actor, eventId: string, to: EventStatus, reason = "") {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    if (!EVENT_MOVES[e.status].includes(to)) throw new UserError(`An event cannot move from ${e.status} to ${to}.`);
    if (to === "open" && e.type === "house") {
      const [safe] = await tx.select().from(goNoGoItems).where(and(eq(goNoGoItems.eventId, eventId), eq(goNoGoItems.key, "safe_occupancy")));
      if (!safe?.done) {
        if (!isAdmin(actor) || reason.trim().length < 10) throw new UserError("Safe occupancy is not confirmed. Confirm it on the go or no-go panel, or have an admin override it with a written reason.", "reason");
        await audit(tx, actor, "occupancy.overridden", { eventId, detail: { reason } });
      }
    }
    if (to === "cancelled" && reason.trim().length < 5) throw new UserError("Write one line that explains the cancellation. It goes in the email to everyone.", "reason");
    await tx.update(events).set({ status: to, updatedAt: new Date() }).where(eq(events.id, eventId));
    await audit(tx, actor, "event.status", { eventId, subject: e.title, detail: { from: e.status, to, ...(reason ? { reason } : {}) } });
    if (to === "cancelled") {
      const people = await tx.select({ id: registrations.profileId }).from(registrations).where(and(eq(registrations.eventId, eventId), inArray(registrations.status, ["confirmed", "waitlisted", "offered", "pending"])));
      const applied = await tx.select({ id: applications.profileId }).from(applications).where(and(eq(applications.eventId, eventId), inArray(applications.status, ["submitted", "in_review", "accepted", "waitlisted", "confirmed"])));
      for (const id of new Set([...people, ...applied].map((p) => p.id))) await mailPerson(tx, e, id, "event_cancelled", { vars: { reason }, dedupeKey: `cancelled:${eventId}:${id}` });
      await tx.update(payments).set({ status: "refund_due", note: "event cancelled" }).where(and(eq(payments.eventId, eventId), eq(payments.status, "paid")));
    }
  });
  if (to === "ended") await closeAttendance(eventId);
}

export async function announce(actor: Actor, eventId: string, v: { title: string; body: string; audience: "everyone" | "checked_in" | "confirmed" | "waitlisted" | "crew"; byEmail: boolean }): Promise<number> {
  mustBeStaff(actor, eventId);
  return asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    const [a] = await tx.insert(announcements).values({ eventId, ...v, createdBy: actor.profileId }).returning();
    await audit(tx, actor, "announcement.sent", { eventId, subject: v.title, detail: { audience: v.audience, byEmail: v.byEmail } });
    if (!v.byEmail) return 0;
    const wanted = { everyone: ["confirmed", "checked_in", "waitlisted", "offered"], checked_in: ["checked_in"], confirmed: ["confirmed", "checked_in"], waitlisted: ["waitlisted", "offered"], crew: [] }[v.audience] as (typeof registrations.$inferSelect)["status"][];
    const ids = v.audience === "crew" ? await tx.selectDistinct({ id: eventRoles.profileId }).from(eventRoles).where(eq(eventRoles.eventId, eventId))
      : await tx.select({ id: registrations.profileId }).from(registrations).where(and(eq(registrations.eventId, eventId), inArray(registrations.status, wanted)));
    /* At events with applications the waitlist and the unconfirmed seats live there. */
    const more = ({ everyone: ["accepted", "waitlisted"], waitlisted: ["waitlisted"] } as Partial<Record<typeof v.audience, ("accepted" | "waitlisted")[]>>)[v.audience];
    if (more) for (const x of await tx.select({ id: applications.profileId }).from(applications).where(and(eq(applications.eventId, eventId), inArray(applications.status, more)))) if (!ids.some((i) => i.id === x.id)) ids.push(x);
    for (const { id } of ids) await mailPerson(tx, e, id, "announcement", { to: `/events/${e.slug}/live`, vars: { title: v.title, body: v.body }, dedupeKey: `ann:${a!.id}:${id}` });
    return ids.length;
  });
}

/** Moves one person's history onto another and closes the duplicate. Where both have a record for the same event, the kept person's stays. */
export async function mergePeople(actor: Actor, keepId: string, dropId: string) {
  if (!isAdmin(actor)) throw new NotAllowed();
  if (keepId === dropId) throw new UserError("Choose two different people.");
  await asSystem(async (tx) => {
    const both = await tx.select().from(profiles).where(inArray(profiles.id, [keepId, dropId])).for("update");
    if (both.length !== 2) throw new NotAllowed();
    for (const t of ["registrations", "applications", "team_members", "logistics", "feedback", "certificates", "demo_proposals", "doubles_entries", "team_posts", "bed_assignments"]) {
      await tx.execute(sql`update ${sql.identifier(t)} x set profile_id = ${keepId} where profile_id = ${dropId} and not exists (select 1 from ${sql.identifier(t)} y where y.event_id = x.event_id and y.profile_id = ${keepId})`);
    }
    await tx.execute(sql`update tickets t set profile_id = r.profile_id from registrations r where r.id = t.registration_id and t.profile_id = ${dropId}`);
    await tx.execute(sql`update payments set profile_id = ${keepId} where profile_id = ${dropId}`);
    await tx.execute(sql`update consents set profile_id = ${keepId} where profile_id = ${dropId}`);
    await tx.execute(sql`update teams set captain_id = ${keepId} where captain_id = ${dropId}`);
    await tx.execute(sql`update access_tokens set revoked_at = now() where profile_id = ${dropId} and revoked_at is null`);
    const drop = both.find((p) => p.id === dropId)!;
    await tx.update(profiles).set({ mergedInto: keepId, deletedAt: new Date(), email: `merged-${dropId}@deleted.invalid`, authUserId: null, handle: null, isPublic: false }).where(eq(profiles.id, dropId));
    await tx.update(profiles).set({ noShowCount: sql`${profiles.noShowCount} + ${drop.noShowCount}` }).where(eq(profiles.id, keepId));
    await audit(tx, actor, "people.merged", { subject: keepId, detail: { merged: dropId } });
  });
}
