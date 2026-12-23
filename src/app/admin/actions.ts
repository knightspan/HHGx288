"use server";
import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { emailIsLive } from "@/adapters/email";
import { storeImage } from "@/adapters/storage";
import { asActor, asSystem } from "@/db/client";
import { awards, deliverables, emailLog, emailTemplates, eventPrivate, events, goNoGoItems, openTables, partnerContacts, partnerEnquiries, partners, PARTNER_STAGES, pledges, profiles, ROLES, sponsorships, EVENT_STATUSES, EVENT_TYPES } from "@/db/schema";
import { TEMPLATES, type TemplateKey } from "@/emails/templates";
import { isAnyStaff, isStaff, mustBeAdmin, mustBeStaff } from "@/lib/actor";
import { SAMPLE } from "@/lib/admin/sample";
import { EVENT_TABLES } from "@/lib/admin/tables";
import { env } from "@/lib/env";
import { NotAllowed, UserError } from "@/lib/errors";
import { createCrewLink, findOrCreateProfile, grantRole, revokeRole } from "@/lib/services/access";
import { assignReviewers, decide, leaveEvent, setWaiver } from "@/lib/services/applications";
import { audit } from "@/lib/services/audit";
import { correctAttendance, resolveConflict } from "@/lib/services/checkin";
import { announce, createEvent, duplicateEvent, mergePeople, setEventStatus, updateEvent } from "@/lib/services/events-admin";
import { assignBed, doublesResult, drawDoubles } from "@/lib/services/house";
import { autoAssign, publishResults, saveAward, setFinalists } from "@/lib/services/judging";
import { queueEmail } from "@/lib/services/mail";
import { refundBatch } from "@/lib/services/payments";
import { cancelPlace, eventVars, markGuardianConsent, pickDemo, reviewPending } from "@/lib/services/registrations";
import { extendDeadline } from "@/lib/services/teams";
import { type ActionState, email, formData, getActor, line, limit, maybe, maybeLink, maybeWhen, run, rupeeAmount, tick, uuid, when, whole } from "../(site)/action-kit";

type A = Promise<ActionState>;
type F = Record<string, string>;
const act = (work: (f: F, raw: FormData) => Promise<Omit<ActionState, "at"> | void>) => async (_: ActionState, d: FormData): A => run(async () => {
  await limit("admin", 600, 600);
  const out = await work(formData(d), d);
  refresh();
  return out;
});
const ev = (f: F) => uuid.parse(f.eventId);
const picked = (raw: FormData) => z.array(uuid).max(500).parse(raw.getAll("ids").map(String));

/* ---- Events ---- */
export const createEventAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const v = z.object({ type: z.enum(EVENT_TYPES), title: line("Title", 100), startsAt: when, endsAt: when, capacity: whole(1, 2000) }).parse(f);
  redirect(`/admin/events/${(await createEvent(await getActor(), v)).id}/settings`);
})(s, d);
export const duplicateAction = async (s: ActionState, d: FormData): A => act(async (f) => { const v = z.object({ title: line("Title", 100), startsAt: when }).parse(f); redirect(`/admin/events/${(await duplicateEvent(await getActor(), ev(f), v.startsAt, v.title)).id}`); })(s, d);
export const eventAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const v = z.object({ title: line("Title", 100), slug: z.string().trim().regex(/^[a-z0-9-]{3,80}$/, "Use small letters, numbers and hyphens."), tagline: maybe(200), pitch: maybe(8000), startsAt: when, endsAt: when, applyOpensAt: maybeWhen, applyClosesAt: maybeWhen, submissionsCloseAt: maybeWhen, venueName: line("Venue", 80), venueAddress: line("Address", 200), capacity: whole(1, 2000), depositPaise: rupeeAmount, budgetTargetPaise: rupeeAmount }).parse(f);
  await updateEvent(await getActor(), ev(f), v);
})(s, d);
export const settingsAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const on = Object.fromEntries(["teams", "judging", "overnight", "doubles", "openTables", "certificates"].map((k) => [k, f[k] === "on"]));
  await updateEvent(await getActor(), ev(f), { settings: { ...f, ...on } });
})(s, d);
export const statusAction = async (s: ActionState, d: FormData): A => act(async (f) => { await setEventStatus(await getActor(), ev(f), z.enum(EVENT_STATUSES).parse(f.to), f.reason ?? ""); return { message: "Status changed." }; })(s, d);
export const goAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(), id = uuid.parse(f.id); mustBeStaff(a, ev(f));
  await asSystem(async (tx) => { const [g] = await tx.update(goNoGoItems).set({ done: f.done === "on", detail: maybe(500).parse(f.detail), updatedAt: new Date() }).where(and(eq(goNoGoItems.id, id), eq(goNoGoItems.eventId, ev(f)))).returning(); if (!g) throw new NotAllowed(); await audit(tx, a, "go_no_go.changed", { eventId: ev(f), subject: g.label, detail: { done: g.done } }); });
})(s, d);
export const privateAction = async (s: ActionState, d: FormData): A => act(async (f) => { const v = z.object({ wifiName: maybe(80), wifiPassword: maybe(80), helpContacts: maybe(500) }).parse(f); await asActor(await getActor(), (tx) => tx.insert(eventPrivate).values({ eventId: ev(f), ...v }).onConflictDoUpdate({ target: eventPrivate.eventId, set: v })); return { message: "Saved. Checked-in people see this on the live page." }; })(s, d);

/** One action edits every programme list. Row-level security checks the organiser; the log records the change. */
export const rowAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(), eventId = ev(f), t = EVENT_TABLES[f.table ?? ""]; mustBeStaff(a, eventId);
  if (!t) throw new NotAllowed();
  const where = f.id ? and(eq(t.table.id, uuid.parse(f.id)), eq(t.table.eventId, eventId)) : undefined;
  const v = f.delete === "yes" ? null : (t.shape.parse(f) as Record<string, unknown>);
  await asActor(a, async (tx) => { if (!v) await tx.delete(t.table).where(where!); else if (where) await tx.update(t.table).set(v as never).where(where); else await tx.insert(t.table).values({ ...v, eventId } as never); });
  await asSystem((tx) => audit(tx, a, `${f.table}.${!v ? "deleted" : f.id ? "changed" : "added"}`, { eventId, subject: v ? t.show({ id: "", ...v })[0] : f.id }));
  return { message: !v ? "Deleted." : f.id ? "Saved." : "Added." };
})(s, d);

/* ---- People ---- */
export const pendingAction = async (s: ActionState, d: FormData): A => act(async (f) => { await reviewPending(await getActor(), ev(f), uuid.parse(f.id), f.approve === "yes"); })(s, d);
export const guardianAction = async (s: ActionState, d: FormData): A => act(async (f) => { await markGuardianConsent(await getActor(), ev(f), uuid.parse(f.id)); return { message: "Recorded." }; })(s, d);
export const cancelPersonAction = async (s: ActionState, d: FormData): A => act(async (f) => { await cancelPlace(await getActor(), ev(f), uuid.parse(f.profileId)); return { message: "Place cancelled and offered on." }; })(s, d);
export const cancelSeatAction = async (s: ActionState, d: FormData): A => act(async (f) => { await leaveEvent(await getActor(), uuid.parse(f.id)); return { message: "Seat cancelled and offered on." }; })(s, d);
export const pickDemoAction = async (s: ActionState, d: FormData): A => act(async (f) => { const slot = f.slot ? whole(1, 30).parse(f.slot) : null, out = await pickDemo(await getActor(), ev(f), uuid.parse(f.id), slot); return { message: [slot && "Emailed.", out && `${out} no longer has a slot. Tell them.`].filter(Boolean).join(" ") || "Saved." }; })(s, d);
export const roleAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(), v = z.object({ email, name: maybe(80), role: z.enum(ROLES) }).parse(f); mustBeStaff(a, ev(f));
  if (v.role === "organiser") mustBeAdmin(a);
  await asSystem(async (tx) => grantRole(tx, a, ev(f), (await findOrCreateProfile(tx, v)).id, v.role));
  return { message: `Done. They sign in with ${v.email} to use it.` };
})(s, d);
export const revokeRoleAction = async (s: ActionState, d: FormData): A => act(async (f) => { await revokeRole(await getActor(), ev(f), uuid.parse(f.id)); return { message: "Role removed, and any helper link with it." }; })(s, d);
export const crewLinkAction = async (s: ActionState, d: FormData): A => act(async (f) => { const v = z.object({ email, name: line("Name", 80), role: z.enum(ROLES) }).parse(f), token = await createCrewLink(await getActor(), ev(f), v); return { message: `Send this to ${v.name} only. It is shown once: ${env.SITE_URL}/crew/${token}` }; })(s, d);
export const theyCameAction = async (s: ActionState, d: FormData): A => act(async (f) => { await correctAttendance(await getActor(), ev(f), uuid.parse(f.id)); return { message: "Corrected. Their deposit and certificate follow from this." }; })(s, d);
export const conflictSeenAction = async (s: ActionState, d: FormData): A => act(async (f) => { await resolveConflict(await getActor(), ev(f), uuid.parse(f.id)); })(s, d);
export const mergeAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(); mustBeAdmin(a);
  const v = z.object({ keep: uuid, dropEmail: email }).parse(f), [drop] = await asSystem((tx) => tx.select({ id: profiles.id }).from(profiles).where(eq(profiles.email, v.dropEmail.toLowerCase())));
  if (!drop) throw new UserError("Nobody has that email address.", "dropEmail");
  await mergePeople(a, v.keep, drop.id); return { message: "Merged. The duplicate is closed." };
})(s, d);

/* ---- Applications ---- */
export const assignReviewersAction = async (s: ActionState, d: FormData): A => act(async (f) => { const r = await assignReviewers(await getActor(), ev(f)); return { message: `${r.assigned} reviews assigned.${r.short ? ` ${r.short} applications still need a second reader: add more reviewers.` : ""}` }; })(s, d);
export const decideAction = async (s: ActionState, d: FormData): A => act(async (f, raw) => { const to = z.enum(["accepted", "waitlisted", "declined"], "Choose what to do.").parse(f.to), n = await decide(await getActor(), ev(f), picked(raw), to); return { message: `${n} ${n === 1 ? "application" : "applications"} ${to}. The emails are on their way.` }; })(s, d);
export const waiverAction = async (s: ActionState, d: FormData): A => act(async (f) => { await setWaiver(await getActor(), ev(f), uuid.parse(f.id), f.granted === "yes"); })(s, d);

/* ---- Judging ---- */
export const autoAssignAction = async (s: ActionState, d: FormData): A => act(async (f) => { const r = await autoAssign(await getActor(), ev(f)); return { message: `${r.added} visits assigned.${r.short ? ` ${r.short} projects do not have enough judges.` : ""}` }; })(s, d);
export const finalistsAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const order = Object.entries(f).filter(([k, v]) => k.startsWith("order-") && v).map(([k, v]) => [uuid.parse(k.slice(6)), Number(v)] as const).sort((x, y) => x[1] - y[1]);
  if (new Set(order.map((o) => o[1])).size !== order.length) throw new UserError("Two teams have the same place in the order.");
  await setFinalists(await getActor(), ev(f), order.map((o) => o[0])); return { message: `${order.length} finalists confirmed.` };
})(s, d);
export const awardAction = async (s: ActionState, d: FormData): A => act(async (f) => { const v = z.object({ projectId: uuid, title: line("Award", 80), citation: maybe(300) }).parse(f); await saveAward(await getActor(), ev(f), v); return { message: "Added. Nobody sees it until you publish." }; })(s, d);
export const removeAwardAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(); mustBeStaff(a, ev(f));
  await asSystem(async (tx) => { const [e] = await tx.select().from(events).where(eq(events.id, ev(f))); if (e?.resultsPublishedAt) throw new UserError("Results are published, so awards are fixed."); await tx.delete(awards).where(and(eq(awards.id, uuid.parse(f.id)), eq(awards.eventId, ev(f)))); await audit(tx, a, "award.removed", { eventId: ev(f), subject: f.id }); });
})(s, d);
export const publishAction = async (s: ActionState, d: FormData): A => act(async (f) => { await publishResults(await getActor(), ev(f)); return { message: "Results are public, and every team has been emailed." }; })(s, d);
export const extendAction = async (s: ActionState, d: FormData): A => act(async (f) => { const v = z.object({ until: when, projectId: maybe(40), reason: line("A reason", 300) }).parse(f); await extendDeadline(await getActor(), ev(f), v.until, v.projectId || null, v.reason); return { message: "Deadline extended and logged." }; })(s, d);

/* ---- House ---- */
export const bedAction = async (s: ActionState, d: FormData): A => act(async (f) => { await assignBed(await getActor(), ev(f), uuid.parse(f.profileId), f.roomId ? uuid.parse(f.roomId) : null); })(s, d);
export const drawAction = async (s: ActionState, d: FormData): A => act(async (f) => { await drawDoubles(await getActor(), ev(f)); return { message: "Pairs drawn. They are on the live page." }; })(s, d);
export const doublesResultAction = async (s: ActionState, d: FormData): A => act(async (f) => { await doublesResult(await getActor(), ev(f), whole(1, 500).parse(f.pair), f.round ? whole(1, 10).parse(f.round) : null); })(s, d);
export const pledgeKeptAction = async (s: ActionState, d: FormData): A => act(async (f) => { await asActor(await getActor(), (tx) => tx.update(pledges).set({ kept: f.kept === "yes" ? true : f.kept === "no" ? false : null }).where(and(eq(pledges.id, uuid.parse(f.id)), eq(pledges.eventId, ev(f))))); })(s, d);
export const hideTableAction = async (s: ActionState, d: FormData): A => act(async (f) => { const a = await getActor(); mustBeStaff(a, ev(f)); await asSystem((tx) => tx.update(openTables).set({ hidden: f.hidden === "yes" }).where(and(eq(openTables.id, uuid.parse(f.id)), eq(openTables.eventId, ev(f))))); })(s, d);

/* ---- News and email ---- */
export const announceAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const v = z.object({ title: line("Title", 120), body: line("Message", 3000), audience: z.enum(["everyone", "checked_in", "confirmed", "waitlisted", "crew"]), byEmail: tick }).parse(f), n = await announce(await getActor(), ev(f), v);
  return { message: v.byEmail ? `Posted, and emailed to ${n} people.` : "Posted on the live page." };
})(s, d);
const scope = (f: F) => (f.eventId ? ev(f) : null);
async function mayEditMail(f: F) { const a = await getActor(), id = scope(f); if (id) mustBeStaff(a, id); else mustBeAdmin(a); const key = f.key as TemplateKey; if (!(key in TEMPLATES)) throw new NotAllowed(); return { a, id, key }; }
export const templateAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const { a, id, key } = await mayEditMail(f);
  if (f.reset === "yes") { await asActor(a, (tx) => tx.delete(emailTemplates).where(and(eq(emailTemplates.key, key), id ? eq(emailTemplates.eventId, id) : undefined))); return { message: "Back to the standard text." }; }
  const v = z.object({ subject: line("Subject", 150), body: line("Body", 5000) }).parse(f);
  await asActor(a, (tx) => tx.insert(emailTemplates).values({ eventId: id, key, ...v }).onConflictDoUpdate({ target: [emailTemplates.eventId, emailTemplates.key], set: { ...v, updatedAt: new Date() } }));
  await asSystem((tx) => audit(tx, a, "email_template.changed", { eventId: id ?? undefined, subject: key }));
})(s, d);
/** A test always goes to the person pressing the button, so it can never reach an attendee. */
export const testEmailAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const { a, id, key } = await mayEditMail(f);
  await asSystem(async (tx) => { const [e] = id ? await tx.select().from(events).where(eq(events.id, id)) : []; await queueEmail(tx, { template: key, to: a.email!, profileId: a.profileId, eventId: id, path: "/me", vars: { ...SAMPLE, ...(e ? eventVars(e) : {}), name: a.name.split(" ")[0] ?? "" } }); });
  return { message: emailIsLive() ? `Sent to ${a.email}.` : "Email is in capture mode, so nothing was sent. The message is in the log below." };
})(s, d);
/** News about an upcoming event, to people who opted in. Can wait until a chosen time. */
export const campaignAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(); mustBeAdmin(a);
  const sendAt = maybeWhen.parse(f.sendAt) ?? new Date();
  const n = await asSystem(async (tx) => {
    const [e] = await tx.select().from(events).where(eq(events.id, ev(f)));
    if (!e || e.status === "draft") throw new UserError("Announce the event first, so the link in the email works.");
    const to = await tx.select().from(profiles).where(and(eq(profiles.marketingOptIn, true)));
    for (const p of to) if (!p.deletedAt) await queueEmail(tx, { template: "next_event", to: p.email, profileId: p.id, eventId: e.id, path: `/events/${e.slug}`, sendAt, dedupeKey: `next:${e.id}:${p.id}`, vars: { name: p.name.split(" ")[0] || "there", ...eventVars(e), tagline: e.tagline } });
    await audit(tx, a, "campaign.queued", { eventId: e.id, detail: { people: to.length, sendAt: sendAt.toISOString() } });
    return to.length;
  });
  return { message: `Queued for ${n} people who asked for event news. Nobody gets the same event twice.` };
})(s, d);
export const cancelMailAction = async (s: ActionState, d: FormData): A => act(async (f) => { const a = await getActor(); mustBeAdmin(a); await asSystem(async (tx) => { const gone = await tx.update(emailLog).set({ status: "failed", error: "cancelled by an admin" }).where(and(eq(emailLog.status, "queued"), eq(emailLog.template, "next_event"), eq(emailLog.eventId, ev(f)))).returning({ id: emailLog.id }); await audit(tx, a, "campaign.cancelled", { eventId: ev(f), detail: { emails: gone.length } }); }); return { message: "Emails that had not gone out are cancelled." }; })(s, d);

/* ---- Money ---- */
export const refundAction = async (s: ActionState, d: FormData): A => act(async (f, raw) => { const r = await refundBatch(await getActor(), ev(f), picked(raw)); return { message: `${r.sent} refunds sent.${r.failed ? ` ${r.failed} failed and stay in the list.` : ""}` }; })(s, d);

/* ---- Partners ---- */
async function staff() { const a = await getActor(); if (!isAnyStaff(a)) throw new NotAllowed(); return a; }
export const partnerAction = async (s: ActionState, d: FormData): A => act(async (f, raw) => {
  const a = await staff(), v = z.object({ name: line("Name", 100), website: maybeLink, notes: maybe(2000), isPublic: tick }).parse(f), file = raw.get("logo");
  const logo = file instanceof File && file.size ? (await storeImage("partners", file)).path : f.dropLogo === "on" ? null : undefined;
  const row = { ...v, website: v.website || null, ...(logo === undefined ? {} : { logoUrl: logo }) };
  const id = await asActor(a, async (tx) => (f.id ? (await tx.update(partners).set(row).where(eq(partners.id, uuid.parse(f.id))).returning())[0]?.id : (await tx.insert(partners).values(row).returning())[0]?.id));
  await asSystem((tx) => audit(tx, a, f.id ? "partner.changed" : "partner.added", { subject: v.name, detail: { isPublic: v.isPublic } }));
  if (!f.id) redirect(`/admin/partners/${id}`);
})(s, d);
export const sponsorAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await staff(), v = z.object({ partnerId: uuid, eventId: uuid, stage: z.enum(PARTNER_STAGES), packageName: maybe(60), amountPaise: rupeeAmount, nextStep: maybe(200) }).parse(f); if (!isStaff(a, v.eventId)) throw new NotAllowed();
  await asActor(a, (tx) => tx.insert(sponsorships).values(v).onConflictDoUpdate({ target: [sponsorships.eventId, sponsorships.partnerId], set: { ...v, updatedAt: new Date() } }));
  await asSystem((tx) => audit(tx, a, "sponsorship.changed", { eventId: v.eventId, subject: v.partnerId, detail: { stage: v.stage, amountPaise: v.amountPaise } }));
})(s, d);
export const contactAction = async (s: ActionState, d: FormData): A => act(async (f) => { const a = await staff(); if (f.delete === "yes") { await asActor(a, (tx) => tx.delete(partnerContacts).where(eq(partnerContacts.id, uuid.parse(f.id)))); return; } const v = z.object({ partnerId: uuid, name: line("Name", 80), email: maybe(200), phone: maybe(20), role: maybe(80) }).parse(f); await asActor(a, (tx) => tx.insert(partnerContacts).values(v)); return { message: "Added." }; })(s, d);
export const deliverableAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await staff();
  await asActor(a, async (tx) => {
    if (f.id) { await tx.update(deliverables).set({ done: f.done === "yes" }).where(eq(deliverables.id, uuid.parse(f.id))); return; }
    const v = z.object({ sponsorshipId: uuid, label: line("What we promised", 160), dueOn: z.union([z.literal(""), z.iso.date()]).default("") }).parse(f); await tx.insert(deliverables).values({ ...v, dueOn: v.dueOn || null });
  });
})(s, d);
export const enquiryDoneAction = async (s: ActionState, d: FormData): A => act(async (f) => { await asActor(await staff(), (tx) => tx.update(partnerEnquiries).set({ handledAt: new Date() }).where(eq(partnerEnquiries.id, uuid.parse(f.id)))); })(s, d);
