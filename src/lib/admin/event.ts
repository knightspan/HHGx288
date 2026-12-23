import "server-only";
import { and, count, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { cache } from "react";
import { notFound } from "next/navigation";
import { asSystem } from "../../db/client";
import { applications, checkInConflicts, events, goNoGoItems, judgeAssignments, payments, projects, registrations, sponsorships } from "../../db/schema";
import { requireStaffPage, uuid } from "../server";

export const adminEvent = cache(async (id: string) => {
  if (!uuid.safeParse(id).success) notFound();
  const a = await requireStaffPage(id), [e] = await asSystem((tx) => tx.select().from(events).where(eq(events.id, id)));
  if (!e) notFound();
  return { a, e };
});
/** The numbers on the overview. Call only after a staff check. */
export const eventNumbers = (id: string) => asSystem(async (tx) => {
  const by = async (t: typeof registrations | typeof applications) => Object.fromEntries((await tx.select({ s: t.status, n: count() }).from(t).where(eq(t.eventId, id)).groupBy(t.status)).map((r) => [r.s, r.n])) as Record<string, number>;
  const reg = await by(registrations), app = await by(applications), [money] = await tx.select({ held: sql<number>`coalesce(sum(${payments.amountPaise}) filter (where ${payments.status} = 'paid'), 0)::int`, due: sql<number>`count(*) filter (where ${payments.status} = 'refund_due' or (${payments.status} = 'paid' and exists (select 1 from registrations r where r.event_id = ${payments.eventId} and r.profile_id = ${payments.profileId} and r.status = 'checked_in')))::int` }).from(payments).where(eq(payments.eventId, id));
  const [sponsor] = await tx.select({ sum: sql<number>`coalesce(sum(${sponsorships.amountPaise}), 0)::int` }).from(sponsorships).where(and(eq(sponsorships.eventId, id), inArray(sponsorships.stage, ["committed", "paid"])));
  const [conflicts] = await tx.select({ n: count() }).from(checkInConflicts).where(and(eq(checkInConflicts.eventId, id), isNull(checkInConflicts.resolvedAt))), [sent] = await tx.select({ n: count() }).from(projects).where(and(eq(projects.eventId, id), isNotNull(projects.submittedAt)));
  const [judging] = await tx.select({ all: count(), done: count(judgeAssignments.submittedAt) }).from(judgeAssignments).where(eq(judgeAssignments.eventId, id)), go = await tx.select().from(goNoGoItems).where(eq(goNoGoItems.eventId, id));
  const n = (o: Record<string, number>, ...k: string[]) => k.reduce((s, x) => s + (o[x] ?? 0), 0);
  return { applications: n(app, "submitted", "in_review", "accepted", "waitlisted", "declined", "confirmed", "expired", "withdrawn", "checked_in", "no_show", "cancelled"), toRead: n(app, "submitted", "in_review"), accepted: n(app, "accepted"), coming: n(reg, "confirmed", "checked_in"), inside: n(reg, "checked_in"), waitlist: n(reg, "waitlisted", "offered") + n(app, "waitlisted"), pending: n(reg, "pending"), noShow: n(reg, "no_show"), held: money!.held, refundsDue: money!.due, committed: sponsor!.sum, conflicts: conflicts!.n, submitted: sent!.n, judging: judging!, go };
});
