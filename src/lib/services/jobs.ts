import { and, eq, gt, inArray, isNull, lt, sql } from "drizzle-orm";
import { asSystem } from "../../db/client";
import { certificates, events, jobRuns, profiles, registrations } from "../../db/schema";
import { reportError } from "../../adapters/errors";
import { readableCode } from "../tokens";
import { expireSeats, remindDeposits } from "./applications";
import { finishBookings } from "./house";
import { drainEmails } from "./mail";
import { reconcile } from "./payments";
import { purgeSensitive } from "./privacy";
import { expireOffers, lockEvent, mailPerson } from "./registrations";

const HOUR = 3_600_000;

/** Three days before, and three hours before. Each goes once per person, however often the job runs. */
export async function sendReminders(now = new Date()): Promise<number> {
  let sent = 0;
  for (const w of [{ hours: 72, col: "reminded3dAt", title: "Three days to go", text: "three days away" }, { hours: 3, col: "reminded3hAt", title: "Doors open soon", text: "about to start" }] as const) {
    const due = await asSystem((tx) => tx.select({ r: registrations }).from(registrations).innerJoin(events, eq(events.id, registrations.eventId))
      .where(and(eq(registrations.status, "confirmed"), isNull(registrations[w.col]), gt(events.startsAt, now), lt(events.startsAt, new Date(now.getTime() + w.hours * HOUR)), inArray(events.status, ["open", "closed", "live"]),
        /* Somebody who signed up yesterday does not need the three-day note as well. */
        lt(registrations.createdAt, new Date(now.getTime() - (w.hours === 72 ? 12 : 1) * HOUR)))));
    for (const { r } of due) await asSystem(async (tx) => {
      const [claimed] = await tx.update(registrations).set({ [w.col]: now }).where(and(eq(registrations.id, r.id), isNull(registrations[w.col]))).returning();
      if (!claimed) return;
      await mailPerson(tx, await lockEvent(tx, r.eventId), r.profileId, "reminder", { vars: { countdown: w.title, countdown_text: w.text } });
      sent++;
    });
  }
  return sent;
}

/** After an event ends: certificates for people who came, then a three-question feedback form. */
export async function afterEvents(now = new Date()): Promise<number> {
  const ended = await asSystem((tx) => tx.select().from(events).where(and(eq(events.status, "ended"), gt(events.endsAt, new Date(now.getTime() - 14 * 24 * HOUR)))));
  let n = 0;
  for (const e of ended) await asSystem(async (tx) => {
    const people = await tx.select({ r: registrations, name: profiles.name }).from(registrations).innerJoin(profiles, eq(profiles.id, registrations.profileId))
      .where(and(eq(registrations.eventId, e.id), eq(registrations.status, "checked_in"), isNull(registrations.feedbackSentAt)));
    for (const { r, name } of people) {
      if (e.settings.certificates) {
        const [c] = await tx.insert(certificates).values({ eventId: e.id, profileId: r.profileId, name: name || "Builder", code: `HH-${readableCode(8)}` }).onConflictDoNothing().returning();
        if (c) await mailPerson(tx, e, r.profileId, "certificate");
      }
      await tx.update(registrations).set({ feedbackSentAt: now }).where(eq(registrations.id, r.id));
      await mailPerson(tx, e, r.profileId, "feedback", { to: `/me/${e.slug}/feedback` });
      n++;
    }
  });
  return n;
}

const JOBS: { name: string; every: number; run: () => Promise<unknown> }[] = [
  { name: "expire-offers", every: 0, run: () => expireOffers() },
  { name: "expire-seats", every: 0, run: () => expireSeats() },
  { name: "deposit-reminders", every: 0, run: () => remindDeposits() },
  { name: "event-reminders", every: 0, run: () => sendReminders() },
  { name: "after-events", every: 0, run: () => afterEvents() },
  { name: "mentor-bookings", every: 0, run: () => finishBookings().then(() => "ok") },
  { name: "purge-sensitive", every: 20 * HOUR, run: () => purgeSensitive() },
  { name: "tidy", every: 20 * HOUR, run: () => asSystem(async (tx) => { await tx.execute(sql`delete from rate_limits where reset_at < now()`); await tx.execute(sql`delete from access_tokens where expires_at < now() - interval '7 days'`); return "ok"; }) },
  { name: "reconcile-payments", every: 20 * HOUR, run: () => reconcile() },
  { name: "send-email", every: 0, run: () => drainEmails(80) },
];

/** One endpoint runs everything. Each job is safe to repeat, so any scheduler can call it at any interval. */
export async function tick(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const j of JOBS) {
    if (j.every) {
      const [last] = await asSystem((tx) => tx.select().from(jobRuns).where(eq(jobRuns.name, j.name)));
      if (last && Date.now() - last.ranAt.getTime() < j.every) { out[j.name] = "not due"; continue; }
    }
    const started = performance.now();
    let result: string;
    try { result = JSON.stringify(await j.run() ?? "ok"); } catch (e) { result = `failed: ${e instanceof Error ? e.message : e}`; await reportError(e, { job: j.name }); }
    out[j.name] = result;
    const row = { ranAt: new Date(), result: result.slice(0, 500), durationMs: performance.now() - started };
    await asSystem((tx) => tx.insert(jobRuns).values({ name: j.name, ...row }).onConflictDoUpdate({ target: jobRuns.name, set: row }));
  }
  return out;
}
