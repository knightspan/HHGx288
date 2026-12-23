import { and, asc, count, desc, eq, inArray, isNull, lt, notInArray, sql } from "drizzle-orm";
import { asSystem, type Tx } from "../../db/client";
import { applicationDecisions, applicationReviews, applications, eventRoles, payments, profiles, registrations, tickets } from "../../db/schema";
import { type Actor, isStaff, mustBePerson, mustBeStaff } from "../actor";
import { type ApplicationStatus, canMove, DECIDED, HOLDS_SEAT, StateError } from "../domain/application-state";
import { entryOpen } from "../domain/event-state";
import { NotAllowed, UserError } from "../errors";
import { rupees } from "../money";
import { stamp } from "../time";
import { dropUnverifiedSessions, findOrCreateProfile, startSession } from "./access";
import { audit } from "./audit";
import { type EventRow, issueTicket, lockEvent, mailPerson, recordConsents } from "./registrations";

export type ApplicationRow = typeof applications.$inferSelect;
/** Reviewers whose totals (3 to 15) differ by this much send the application to a third reader. */
export const TIE_BREAK_GAP = 2;

/** The only function that changes an application's status. The database rejects any other route. */
export async function moveApplication(tx: Tx, id: string, to: ApplicationStatus, by: Actor | null, reason?: string, extra: Partial<typeof applications.$inferInsert> = {}): Promise<ApplicationRow> {
  const [a] = await tx.select().from(applications).where(eq(applications.id, id)).for("update");
  if (!a) throw new NotAllowed();
  if (!canMove(a.status, to)) throw new StateError(a.status, to);
  await tx.execute(sql`select set_config('app.transition', 'ok', true)`);
  const [next] = await tx.update(applications).set({ ...extra, status: to, updatedAt: new Date() }).where(eq(applications.id, id)).returning();
  await tx.execute(sql`select set_config('app.transition', '', true)`);
  await tx.insert(applicationDecisions).values({ applicationId: id, fromStatus: a.status, toStatus: to, decidedBy: by?.profileId ?? null, reason: reason ?? null });
  await audit(tx, by, `application.${to}`, { eventId: a.eventId, subject: id, detail: { from: a.status, ...(reason ? { reason } : {}) } });
  return next!;
}

export interface ApplicationInput {
  eventId: string; name: string; email: string; city: string; buildLink: string; hardPart: string; willShip: string; teammates: string;
  needsBed: boolean; needsWaiver: boolean; isAdult: boolean; terms: boolean; marketing: boolean;
}
export async function submitApplication(actor: Actor, input: ApplicationInput): Promise<{ outcome: "submitted" | "check_email"; session: string | null }> {
  if (!input.isAdult) throw new UserError("Hacker houses run overnight, so they are for people aged 18 or over.", "isAdult");
  if (!input.terms) throw new UserError("Please read and accept the code of conduct and privacy notice.", "terms");
  return asSystem(async (tx) => {
    const e = await lockEvent(tx, input.eventId);
    if (e.settings.entry !== "application" || !entryOpen(e)) throw new UserError("Applications are closed for this event.");
    const person = await findOrCreateProfile(tx, input);
    const self = actor.profileId === person.id;
    const answers = { buildLink: input.buildLink, hardPart: input.hardPart, willShip: input.willShip, teammates: input.teammates, city: input.city, needsBed: input.needsBed, needsWaiver: input.needsWaiver, isAdult: true };
    const [existing] = await tx.select().from(applications).where(and(eq(applications.eventId, e.id), eq(applications.profileId, person.id)));
    if (existing && existing.status !== "draft") {
      if (!self) { await mailPerson(tx, e, person.id, "application_received"); return { outcome: "check_email", session: null }; }
      if (existing.status !== "submitted") throw new UserError("Your application is already being read, so it cannot be changed.");
      await tx.update(applications).set({ ...answers, updatedAt: new Date() }).where(eq(applications.id, existing.id));
      return { outcome: "submitted", session: null };
    }
    const row = existing ?? (await tx.insert(applications).values({ eventId: e.id, profileId: person.id, ...answers }).returning())[0]!;
    await moveApplication(tx, row.id, "submitted", null, undefined, { ...answers, submittedAt: new Date() });
    await recordConsents(tx, person.id, e.id, { terms: true, marketing: input.marketing, adult: true });
    if (input.marketing) await tx.update(profiles).set({ marketingOptIn: true }).where(eq(profiles.id, person.id));
    await mailPerson(tx, e, person.id, "application_received");
    if (self) return { outcome: "submitted", session: null };
    if (!person.isNew) { await dropUnverifiedSessions(tx, person.id); return { outcome: "check_email", session: null }; }
    return { outcome: "submitted", session: await startSession(tx, person.id, "guest", { verified: false }) };
  });
}

/* ---- Review ---- */
async function leastBusyReviewers(tx: Tx, eventId: string, exclude: string[], howMany: number, applicantId: string): Promise<string[]> {
  const rows = await tx.select({ id: eventRoles.profileId, n: count(applicationReviews.id) }).from(eventRoles)
    .leftJoin(applicationReviews, eq(applicationReviews.reviewerId, eventRoles.profileId))
    .where(and(eq(eventRoles.eventId, eventId), eq(eventRoles.role, "reviewer"), notInArray(eventRoles.profileId, [...exclude, applicantId])))
    .groupBy(eventRoles.profileId).orderBy(asc(count(applicationReviews.id)), asc(eventRoles.profileId)).limit(howMany);
  return rows.map((r) => r.id);
}
/** Gives every submitted application two readers and moves it into review. */
export async function assignReviewers(actor: Actor, eventId: string): Promise<{ assigned: number; short: number }> {
  mustBeStaff(actor, eventId);
  return asSystem(async (tx) => {
    await lockEvent(tx, eventId);
    const apps = await tx.select().from(applications).where(and(eq(applications.eventId, eventId), inArray(applications.status, ["submitted", "in_review"]))).orderBy(asc(applications.submittedAt));
    let assigned = 0, short = 0;
    for (const a of apps) {
      const have = await tx.select({ id: applicationReviews.reviewerId }).from(applicationReviews).where(eq(applicationReviews.applicationId, a.id));
      const need = 2 - have.length;
      if (need > 0) {
        const pick = await leastBusyReviewers(tx, eventId, have.map((h) => h.id), need, a.profileId);
        if (pick.length) await tx.insert(applicationReviews).values(pick.map((reviewerId) => ({ applicationId: a.id, reviewerId })));
        assigned += pick.length;
        if (pick.length < need) short++;
        if (!pick.length && !have.length) continue;
      }
      if (a.status === "submitted") await moveApplication(tx, a.id, "in_review", actor);
    }
    return { assigned, short };
  });
}

export async function submitReview(actor: Actor, reviewId: string, r: { works: number; hard: number; realistic: number; note: string; tags: string }): Promise<{ eventId: string; thirdReader: boolean }> {
  const me = mustBePerson(actor);
  return asSystem(async (tx) => {
    const [row] = await tx.select({ r: applicationReviews, a: applications }).from(applicationReviews).innerJoin(applications, eq(applications.id, applicationReviews.applicationId))
      .where(and(eq(applicationReviews.id, reviewId), eq(applicationReviews.reviewerId, me)));
    if (!row || !actor.roles.some((x) => x.eventId === row.a.eventId && x.role === "reviewer")) throw new NotAllowed();
    if (row.a.status !== "in_review") throw new UserError("A decision has already been made on this application.");
    await tx.update(applicationReviews).set({ ...r, submittedAt: new Date() }).where(eq(applicationReviews.id, reviewId));
    const done = (await tx.select().from(applicationReviews).where(eq(applicationReviews.applicationId, row.a.id))).filter((x) => x.submittedAt);
    const totals = done.map((x) => x.works! + x.hard! + x.realistic!);
    const third = done.length === 2 && Math.abs(totals[0]! - totals[1]!) >= TIE_BREAK_GAP;
    if (third) {
      const [extra] = await leastBusyReviewers(tx, row.a.eventId, done.map((d) => d.reviewerId), 1, row.a.profileId);
      if (extra) await tx.insert(applicationReviews).values({ applicationId: row.a.id, reviewerId: extra, isTieBreak: true }).onConflictDoNothing();
    }
    return { eventId: row.a.eventId, thirdReader: third };
  });
}

/* ---- Decisions ---- */
const seatsHeld = async (tx: Tx, eventId: string) => (await tx.select({ n: count() }).from(applications).where(and(eq(applications.eventId, eventId), inArray(applications.status, [...HOLDS_SEAT]))))[0]!.n;

const depositLine = (e: EventRow, waived: boolean) => e.depositPaise === 0 ? "There is nothing to pay."
  : waived ? "Your deposit is waived, so there is nothing to pay." : `A ${rupees(e.depositPaise)} deposit holds it, and it is refunded after you check in.`;

async function accept(tx: Tx, e: EventRow, id: string, by: Actor | null, reason?: string) {
  const confirmBy = new Date(Date.now() + e.settings.confirmWithinHours * 3_600_000);
  const a = await moveApplication(tx, id, "accepted", by, reason, { confirmBy, decidedAt: new Date() });
  await mailPerson(tx, e, a.profileId, "accepted", { vars: { deadline: stamp(confirmBy), deposit: depositLine(e, a.waiverGranted) } });
}

export async function decide(actor: Actor, eventId: string, ids: string[], to: "accepted" | "waitlisted" | "declined"): Promise<number> {
  mustBeStaff(actor, eventId);
  if (!ids.length) throw new UserError("Select at least one application.");
  return asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    const rows = await tx.select().from(applications).where(and(eq(applications.eventId, eventId), inArray(applications.id, ids)));
    if (rows.length !== ids.length) throw new NotAllowed();
    if (to === "accepted") {
      const free = e.capacity - (await seatsHeld(tx, eventId));
      if (ids.length > free) throw new UserError(`Only ${free} ${free === 1 ? "seat is" : "seats are"} free, and you selected ${ids.length}.`);
    }
    for (const a of rows) {
      if (to === "accepted") { await accept(tx, e, a.id, actor); continue; }
      await moveApplication(tx, a.id, to, actor, undefined, { decidedAt: new Date() });
      await mailPerson(tx, e, a.profileId, to === "declined" ? "declined" : "application_waitlisted");
    }
    return rows.length;
  });
}

/** When a seat frees up, the best-scored waitlisted application gets it. */
export async function promoteFromWaitlist(tx: Tx, e: EventRow) {
  if (!["open", "closed", "live"].includes(e.status) || new Date() > e.startsAt) return;
  for (let free = e.capacity - (await seatsHeld(tx, e.id)); free > 0; free--) {
    const [next] = await tx.select({ id: applications.id }).from(applications).leftJoin(applicationReviews, eq(applicationReviews.applicationId, applications.id))
      .where(and(eq(applications.eventId, e.id), eq(applications.status, "waitlisted"))).groupBy(applications.id)
      .orderBy(desc(sql`coalesce(avg(${applicationReviews.works} + ${applicationReviews.hard} + ${applicationReviews.realistic}), 0)`), asc(applications.submittedAt)).limit(1);
    if (!next) return;
    await accept(tx, e, next.id, null, "seat freed, next on the waitlist");
  }
}

/** Turns an accepted application into a seat with a ticket. Called by the payment webhook and by waivers. */
export async function confirmSeat(tx: Tx, e: EventRow, a: ApplicationRow, by: Actor | null, reason: string) {
  await moveApplication(tx, a.id, "confirmed", by, reason);
  const [r] = await tx.insert(registrations).values({ eventId: e.id, profileId: a.profileId, status: "confirmed", building: a.willShip.slice(0, 200) })
    .onConflictDoUpdate({ target: [registrations.eventId, registrations.profileId], set: { status: "confirmed", cancelledAt: null } }).returning();
  await issueTicket(tx, r!);
  await mailPerson(tx, e, a.profileId, "deposit_received", { vars: { deposit: reason === "deposit paid" ? `We received your ${rupees(e.depositPaise)} deposit. It is refunded after you check in.` : "No deposit is needed." } });
  await mailPerson(tx, e, a.profileId, "logistics", { to: `/me/${e.slug}/logistics` });
}

/** For accepted people who owe nothing: a waiver, or an event without a deposit. */
export async function confirmFree(actor: Actor, applicationId: string) {
  const me = mustBePerson(actor);
  await asSystem(async (tx) => {
    const [a] = await tx.select().from(applications).where(and(eq(applications.id, applicationId), eq(applications.profileId, me)));
    if (!a) throw new NotAllowed();
    const e = await lockEvent(tx, a.eventId);
    if (a.status !== "accepted") throw new UserError("This seat is not waiting for confirmation.");
    if (!a.waiverGranted && e.depositPaise > 0) throw new UserError("This seat needs the deposit first.");
    if (a.confirmBy && a.confirmBy < new Date()) throw new UserError("The time to confirm this seat has passed.");
    await confirmSeat(tx, e, a, actor, a.waiverGranted ? "deposit waived" : "no deposit");
  });
}
export async function setWaiver(actor: Actor, eventId: string, applicationId: string, granted: boolean) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    const [a] = await tx.update(applications).set({ waiverGranted: granted }).where(and(eq(applications.id, applicationId), eq(applications.eventId, eventId))).returning();
    if (!a) throw new NotAllowed();
    await audit(tx, actor, granted ? "deposit.waived" : "deposit.waiver_removed", { eventId, subject: applicationId });
  });
}

/** Withdraw before confirming, or cancel after. Either way the seat moves on. Organisers of the event can do it for somebody. */
export async function leaveEvent(actor: Actor, applicationId: string) {
  const me = mustBePerson(actor);
  await asSystem(async (tx) => {
    const [a] = await tx.select().from(applications).where(eq(applications.id, applicationId));
    if (!a || (a.profileId !== me && !isStaff(actor, a.eventId))) throw new NotAllowed();
    const e = await lockEvent(tx, a.eventId);
    await moveApplication(tx, a.id, a.status === "confirmed" ? "cancelled" : "withdrawn", actor);
    if (a.status === "confirmed") {
      const [r] = await tx.update(registrations).set({ status: "cancelled", cancelledAt: new Date() }).where(and(eq(registrations.eventId, e.id), eq(registrations.profileId, a.profileId))).returning();
      if (r) await tx.update(tickets).set({ voidedAt: new Date() }).where(eq(tickets.registrationId, r.id));
      await tx.update(payments).set({ status: "refund_due", note: "cancelled before the event" }).where(and(eq(payments.applicationId, a.id), eq(payments.status, "paid")));
    }
    await promoteFromWaitlist(tx, e);
  });
}

export async function expireSeats(now = new Date()): Promise<number> {
  const due = await asSystem((tx) => tx.select({ id: applications.id, eventId: applications.eventId }).from(applications).where(and(eq(applications.status, "accepted"), lt(applications.confirmBy, now))));
  for (const d of due) await asSystem(async (tx) => {
    const e = await lockEvent(tx, d.eventId);
    const [a] = await tx.select().from(applications).where(eq(applications.id, d.id));
    if (a?.status !== "accepted") return;
    await moveApplication(tx, d.id, "expired", null, "not confirmed in time");
    await promoteFromWaitlist(tx, e);
  });
  return due.length;
}
export async function remindDeposits(now = new Date()): Promise<number> {
  const soon = new Date(now.getTime() + 24 * 3_600_000);
  const due = await asSystem((tx) => tx.select().from(applications).where(and(eq(applications.status, "accepted"), lt(applications.confirmBy, soon), sql`${applications.confirmBy} > ${now.toISOString()}::timestamptz`, isNull(applications.depositRemindedAt))));
  for (const a of due) await asSystem(async (tx) => {
    const e = await lockEvent(tx, a.eventId);
    await tx.update(applications).set({ depositRemindedAt: now }).where(eq(applications.id, a.id));
    await mailPerson(tx, e, a.profileId, "deposit_reminder", { vars: { deadline: stamp(a.confirmBy!) } });
  });
  return due.length;
}
export const identityVisible = (status: ApplicationStatus) => DECIDED.includes(status);
