import { and, asc, count, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { asSystem, type Tx } from "../../db/client";
import { consents, demoProposals, events, profiles, registrations, tickets, waitlistOffers } from "../../db/schema";
import { type Actor, isStaff, mustBePerson, mustBeStaff } from "../actor";
import { entryOpen } from "../domain/event-state";
import { NotAllowed, UserError } from "../errors";
import { dateRange, stamp } from "../time";
import { newToken, sha256 } from "../tokens";
import { dropUnverifiedSessions, findOrCreateProfile, issuePass, startSession } from "./access";
import { audit } from "./audit";
import { queueEmail } from "./mail";

export type EventRow = typeof events.$inferSelect;
export const POLICY_VERSION = "2026-12-draft";
/** Statuses that use up a place. An open offer holds the place it offers. */
const HOLDS = ["confirmed", "checked_in", "offered"] as const;

/** Locks the event row. Everything that counts or takes places goes through this, so requests queue instead of racing. */
export async function lockEvent(tx: Tx, eventId: string): Promise<EventRow> {
  const [e] = await tx.select().from(events).where(eq(events.id, eventId)).for("update");
  if (!e) throw new NotAllowed();
  return e;
}
export const eventVars = (e: EventRow) => ({ event: e.title, when: dateRange(e.startsAt, e.endsAt), where: `${e.venueName}, ${e.venueAddress}` });

const placesTaken = async (tx: Tx, eventId: string) =>
  (await tx.select({ n: count() }).from(registrations).where(and(eq(registrations.eventId, eventId), inArray(registrations.status, [...HOLDS]))))[0]!.n;

export async function issueTicket(tx: Tx, r: { id: string; eventId: string; profileId: string }, kind = "builder") {
  const code = newToken(18);
  await tx.insert(tickets).values({ registrationId: r.id, eventId: r.eventId, profileId: r.profileId, kind, code, codeHash: sha256(code) })
    .onConflictDoUpdate({ target: tickets.registrationId, set: { voidedAt: null } });
}

export async function mailPerson(tx: Tx, e: EventRow, profileId: string, template: Parameters<typeof queueEmail>[1]["template"], o: { vars?: Record<string, string>; to?: string; dedupeKey?: string } = {}) {
  const [p] = await tx.select().from(profiles).where(eq(profiles.id, profileId));
  if (!p || p.deletedAt) return;
  const pass = await issuePass(tx, profileId, e.id, e.endsAt);
  await queueEmail(tx, {
    template, to: p.email, profileId, eventId: e.id, dedupeKey: o.dedupeKey,
    path: `/p/${pass}?to=${encodeURIComponent(o.to ?? `/me/${e.slug}`)}`, vars: { name: p.name.split(" ")[0] || "there", ...eventVars(e), ...o.vars },
  });
}

export const recordConsents = (tx: Tx, profileId: string, eventId: string | null, kinds: Record<string, boolean>) =>
  tx.insert(consents).values(Object.entries(kinds).map(([kind, granted]) => ({ profileId, eventId, kind, granted, version: POLICY_VERSION })));

export interface RsvpInput {
  eventId: string; name: string; email: string; phone: string; city: string; building: string;
  isAdult: boolean; terms: boolean; marketing: boolean; demo?: { title: string; summary: string; link?: string } | null;
}
export interface RsvpResult { outcome: "confirmed" | "waitlisted" | "pending" | "check_email"; session: string | null }

export async function rsvp(actor: Actor, input: RsvpInput): Promise<RsvpResult> {
  if (!input.terms) throw new UserError("Please read and accept the code of conduct and privacy notice.", "terms");
  return asSystem(async (tx) => {
    const e = await lockEvent(tx, input.eventId);
    if (e.settings.entry !== "rsvp" || !entryOpen(e)) throw new UserError("RSVPs are closed for this event.");
    if (e.settings.overnight && !input.isAdult) throw new UserError("This event runs overnight, so it is for people aged 18 or over.", "isAdult");
    const person = await findOrCreateProfile(tx, input);
    const self = actor.profileId === person.id;
    const [existing] = await tx.select().from(registrations).where(and(eq(registrations.eventId, e.id), eq(registrations.profileId, person.id)));
    if (existing && !["cancelled", "declined"].includes(existing.status)) {
      /* Do not reveal on screen that this address is registered: tell its owner by email instead. */
      if (!self) { await mailPerson(tx, e, person.id, existing.status === "confirmed" ? "rsvp_confirmed" : "waitlisted"); return { outcome: "check_email", session: null }; }
      return { outcome: existing.status === "confirmed" ? "confirmed" : "waitlisted", session: null };
    }
    const [p] = await tx.select().from(profiles).where(eq(profiles.id, person.id));
    const [queue] = await tx.select({ n: count() }).from(registrations).where(and(eq(registrations.eventId, e.id), eq(registrations.status, "waitlisted")));
    const status = p!.noShowCount >= e.settings.approvalAfterNoShows ? "pending"
      : (await placesTaken(tx, e.id)) < e.capacity && queue!.n === 0 ? "confirmed" : "waitlisted";
    const values = { status, building: input.building, isMinor: !input.isAdult, waitlistedAt: status === "waitlisted" ? new Date() : null, cancelledAt: null, updatedAt: new Date() } as const;
    const [r] = await tx.insert(registrations).values({ eventId: e.id, profileId: person.id, ...values })
      .onConflictDoUpdate({ target: [registrations.eventId, registrations.profileId], set: values }).returning();
    if (status === "confirmed") await issueTicket(tx, r!);
    if (input.demo?.title) {
      await tx.insert(demoProposals).values({ eventId: e.id, profileId: person.id, title: input.demo.title, summary: input.demo.summary, link: input.demo.link || null }).onConflictDoNothing();
    }
    await recordConsents(tx, person.id, e.id, { terms: true, marketing: input.marketing });
    if (input.marketing) await tx.update(profiles).set({ marketingOptIn: true }).where(eq(profiles.id, person.id));
    await mailPerson(tx, e, person.id, status === "confirmed" ? "rsvp_confirmed" : status === "pending" ? "rsvp_pending" : "waitlisted");
    if (self) return { outcome: status, session: null };
    if (!person.isNew) { await dropUnverifiedSessions(tx, person.id); return { outcome: "check_email", session: null }; }
    return { outcome: status, session: await startSession(tx, person.id, "guest", { verified: false }) };
  });
}

/** Offers free places to the waitlist, oldest first, until the event is full or the list is empty. */
export async function offerNext(tx: Tx, e: EventRow): Promise<number> {
  if (e.settings.entry !== "rsvp" || !["open", "closed", "live"].includes(e.status) || new Date() > e.endsAt) return 0;
  let made = 0;
  for (let free = e.capacity - (await placesTaken(tx, e.id)); free > 0; free--) {
    const [next] = await tx.select().from(registrations).where(and(eq(registrations.eventId, e.id), eq(registrations.status, "waitlisted")))
      .orderBy(asc(registrations.waitlistedAt), asc(registrations.createdAt)).limit(1);
    if (!next) break;
    const expiresAt = new Date(Math.min(Date.now() + e.settings.waitlistOfferHours * 3_600_000, Math.max(e.startsAt.getTime(), Date.now() + 30 * 60_000)));
    await tx.update(registrations).set({ status: "offered", updatedAt: new Date() }).where(eq(registrations.id, next.id));
    await tx.insert(waitlistOffers).values({ eventId: e.id, registrationId: next.id, expiresAt });
    await mailPerson(tx, e, next.profileId, "place_offered", { vars: { deadline: stamp(expiresAt) } });
    made++;
  }
  return made;
}

export async function answerOffer(actor: Actor, eventId: string, accept: boolean) {
  const me = mustBePerson(actor);
  return asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    const [row] = await tx.select({ r: registrations, o: waitlistOffers }).from(waitlistOffers).innerJoin(registrations, eq(registrations.id, waitlistOffers.registrationId))
      .where(and(eq(registrations.eventId, e.id), eq(registrations.profileId, me), isNull(waitlistOffers.outcome)));
    if (!row) throw new UserError("There is no open offer for you at this event.");
    if (row.o.expiresAt <= new Date()) throw new UserError("This offer has expired and the place has gone to the next person.");
    await tx.update(waitlistOffers).set({ outcome: accept ? "accepted" : "declined" }).where(eq(waitlistOffers.id, row.o.id));
    await tx.update(registrations).set({ status: accept ? "confirmed" : "cancelled", cancelledAt: accept ? null : new Date(), updatedAt: new Date() }).where(eq(registrations.id, row.r.id));
    if (accept) { await issueTicket(tx, row.r); await mailPerson(tx, e, me, "rsvp_confirmed"); } else await offerNext(tx, e);
  });
}

export async function expireOffers(now = new Date()): Promise<number> {
  const due = await asSystem((tx) => tx.selectDistinct({ eventId: waitlistOffers.eventId }).from(waitlistOffers).where(and(isNull(waitlistOffers.outcome), lt(waitlistOffers.expiresAt, now))));
  let expired = 0;
  for (const { eventId } of due) await asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    const gone = await tx.update(waitlistOffers).set({ outcome: "expired" }).where(and(eq(waitlistOffers.eventId, eventId), isNull(waitlistOffers.outcome), lt(waitlistOffers.expiresAt, now))).returning();
    if (gone.length) await tx.update(registrations).set({ status: "cancelled", cancelledAt: now }).where(inArray(registrations.id, gone.map((g) => g.registrationId)));
    expired += gone.length;
    await offerNext(tx, e);
  });
  return expired;
}

export async function cancelPlace(actor: Actor, eventId: string, profileId = actor.profileId) {
  const me = mustBePerson(actor);
  if (profileId !== me && !isStaff(actor, eventId)) throw new NotAllowed();
  await asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    if (e.settings.entry === "application") throw new UserError("Cancel this seat from your application.");
    const [r] = await tx.update(registrations).set({ status: "cancelled", cancelledAt: new Date(), updatedAt: new Date() })
      .where(and(eq(registrations.eventId, eventId), eq(registrations.profileId, profileId!), inArray(registrations.status, ["confirmed", "waitlisted", "offered", "pending"]))).returning();
    if (!r) throw new UserError("There is no place to cancel. It may already be cancelled, or you have checked in.");
    await tx.update(tickets).set({ voidedAt: new Date() }).where(eq(tickets.registrationId, r.id));
    await tx.update(waitlistOffers).set({ outcome: "declined" }).where(and(eq(waitlistOffers.registrationId, r.id), isNull(waitlistOffers.outcome)));
    if (profileId !== me) await audit(tx, actor, "registration.cancelled", { eventId, subject: profileId! });
    await offerNext(tx, e);
  });
}

/** Approves or declines an RSVP that was held after repeated no-shows. */
export async function reviewPending(actor: Actor, eventId: string, registrationId: string, approve: boolean) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    const [r] = await tx.select().from(registrations).where(and(eq(registrations.id, registrationId), eq(registrations.eventId, eventId), eq(registrations.status, "pending")));
    if (!r) throw new UserError("This RSVP is no longer waiting for approval.");
    const room = (await placesTaken(tx, eventId)) < e.capacity;
    const status = !approve ? "declined" : room ? "confirmed" : "waitlisted";
    await tx.update(registrations).set({ status, waitlistedAt: status === "waitlisted" ? new Date() : null }).where(eq(registrations.id, r.id));
    if (status === "confirmed") await issueTicket(tx, r);
    await mailPerson(tx, e, r.profileId, status === "confirmed" ? "rsvp_confirmed" : status === "waitlisted" ? "waitlisted" : "declined");
    await audit(tx, actor, `rsvp.${approve ? "approved" : "declined"}`, { eventId, subject: r.profileId });
  });
}
export async function markGuardianConsent(actor: Actor, eventId: string, registrationId: string) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    await tx.update(registrations).set({ guardianConsentReceived: true }).where(and(eq(registrations.id, registrationId), eq(registrations.eventId, eventId)));
    await audit(tx, actor, "guardian_consent.received", { eventId, subject: registrationId });
  });
}
/** Gives a guest a demo slot and tells them by email. Returns the name of anybody who lost that slot, so an organiser can call them. */
export async function pickDemo(actor: Actor, eventId: string, proposalId: string, slot: number | null): Promise<string | null> {
  mustBeStaff(actor, eventId);
  return asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    if (slot !== null && (slot < 1 || slot > e.settings.demoSlots)) throw new UserError(`Choose a slot from 1 to ${e.settings.demoSlots}.`);
    const [d] = await tx.select().from(demoProposals).where(and(eq(demoProposals.id, proposalId), eq(demoProposals.eventId, eventId)));
    if (!d) throw new NotAllowed();
    if (d.slot === slot) return null;
    const [r] = await tx.select({ status: registrations.status }).from(registrations).where(and(eq(registrations.eventId, eventId), eq(registrations.profileId, d.profileId)));
    if (slot && !["confirmed", "checked_in"].includes(r?.status ?? "")) throw new UserError("They do not have a place at this event yet.");
    const [out] = slot === null ? [d] : await tx.update(demoProposals).set({ slot: null, status: "proposed" }).where(and(eq(demoProposals.eventId, eventId), eq(demoProposals.slot, slot))).returning();
    await tx.update(demoProposals).set({ slot, status: slot ? "picked" : "proposed" }).where(eq(demoProposals.id, d.id));
    if (slot) await mailPerson(tx, e, d.profileId, "demo_picked", { vars: { title: d.title, slot: String(slot) } });
    await audit(tx, actor, "demo.slot", { eventId, subject: proposalId, detail: { slot } });
    if (!out) return null;
    return (await tx.select({ name: profiles.name }).from(profiles).where(eq(profiles.id, out.profileId)))[0]?.name ?? null;
  });
}
export const waitlistPosition = async (tx: Tx, r: typeof registrations.$inferSelect) =>
  (await tx.select({ n: count() }).from(registrations).where(and(eq(registrations.eventId, r.eventId), eq(registrations.status, "waitlisted"), sql`${registrations.waitlistedAt} <= ${r.waitlistedAt?.toISOString() ?? null}::timestamptz`)))[0]!.n;
