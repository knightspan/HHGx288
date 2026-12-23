"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { storeImage, deleteImage } from "@/adapters/storage";
import { paymentsAreFake } from "@/adapters/payments";
import { asActor, asSystem } from "@/db/client";
import { consents, crewShiftClaims, crewShifts, feedback, FOOD_CHOICES, openTables, partners, profileSkills, profiles, registrations, sponsorships } from "@/db/schema";
import { hasRole, isStaff, mustBePerson } from "@/lib/actor";
import { env } from "@/lib/env";
import { NotAllowed, UserError } from "@/lib/errors";
import { endSession } from "@/lib/services/access";
import { confirmFree, leaveEvent } from "@/lib/services/applications";
import { addTable, bookMentor, closeBooking, reportIncident, saveLogistics, savePledge, toggleDoubles } from "@/lib/services/house";
import { startDeposit } from "@/lib/services/payments";
import { deleteAccount } from "@/lib/services/privacy";
import { answerOffer, cancelPlace, POLICY_VERSION } from "@/lib/services/registrations";
import { addScreenshot, createTeam, joinTeam, leaveTeam, messagePerson, removePost, removeScreenshot, renewInvite, savePost, saveProject } from "@/lib/services/teams";
import { type ActionState, clearSessionCookie, COOKIE, formData, getActor, limit, line, maybe, maybeId, maybeLink, maybeWhen, run, tick, uuid, when, whole } from "../action-kit";

type A = Promise<ActionState>;
/* Every action below works on the signed-in person. Ownership is checked again inside each service. */
const act = (work: (f: Record<string, string>, raw: FormData) => Promise<Omit<ActionState, "at"> | void>) => async (_: ActionState, f: FormData): A => run(async () => {
  await limit("me", 120, 600);
  const out = await work(formData(f), f);
  refresh();
  return out;
});
const ev = (f: Record<string, string>) => uuid.parse(f.eventId);

export const cancelAction = async (s: ActionState, d: FormData): A => act(async (f) => { await cancelPlace(await getActor(), ev(f)); return { message: "Your place is free again. Thank you for telling us." }; })(s, d);
export const offerAction = async (s: ActionState, d: FormData): A => act(async (f) => { const yes = f.answer === "yes"; await answerOffer(await getActor(), ev(f), yes); return { message: yes ? "You are in. Your ticket is below." : "Thank you. We have offered the place to the next person." }; })(s, d);
export const confirmFreeAction = async (s: ActionState, d: FormData): A => act(async (f) => { await confirmFree(await getActor(), uuid.parse(f.id)); return { message: "Your seat is confirmed." }; })(s, d);
export const leaveAction = async (s: ActionState, d: FormData): A => act(async (f) => { await leaveEvent(await getActor(), uuid.parse(f.id)); return { message: "Done. Your seat goes to somebody on the waitlist." }; })(s, d);

export async function startDepositAction(applicationId: string): Promise<{ error?: string; go?: string; order?: { key: string; orderId: string; amount: number; name: string; email: string; title: string } }> {
  const out: { order?: { key: string; orderId: string; amount: number; name: string; email: string; title: string }; go?: string } = {};
  const r = await run(async () => {
    await limit("deposit", 10, 600);
    const o = await startDeposit(await getActor(), uuid.parse(applicationId));
    if (paymentsAreFake()) out.go = `/dev/checkout/${o.orderId}`;
    else out.order = { key: env.RAZORPAY_KEY_ID!, orderId: o.orderId, amount: o.amountPaise, name: o.name, email: o.email, title: o.event.title };
  });
  return r.ok ? out : { error: r.message };
}

export const logisticsAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const v = z.object({ arrival: maybeWhen, departure: maybeWhen, needsBed: tick, womenOnlyRoom: tick, roommateRequest: maybe(200), food: z.enum(FOOD_CHOICES), tshirt: maybe(10), allergies: maybe(300), accessNeeds: maybe(300), emergencyContact: maybe(200) }).parse(f);
  if (v.arrival && v.departure && v.departure <= v.arrival) throw new UserError("You leave before you arrive. Check the two times.", "departure");
  await saveLogistics(await getActor(), ev(f), { ...v, allergies: v.allergies || null, accessNeeds: v.accessNeeds || null, emergencyContact: v.emergencyContact || null });
  return { message: "Saved. You can change this until the event starts." };
})(s, d);
export const feedbackAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(), me = mustBePerson(a), eventId = ev(f);
  const v = z.object({ score: whole(0, 10), best: maybe(1000), fix: maybe(1000), met: maybe(500) }).parse(f);
  await asActor(a, async (tx) => {
    const [r] = await tx.select().from(registrations).where(and(eq(registrations.eventId, eventId), eq(registrations.profileId, me), eq(registrations.status, "checked_in")));
    if (!r) throw new UserError("Feedback is for people who came to the event.");
    await tx.insert(feedback).values({ eventId, profileId: me, ...v }).onConflictDoUpdate({ target: [feedback.eventId, feedback.profileId], set: v });
  });
  return { message: "Thank you. We read every answer." };
})(s, d);

export const profileAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(), me = mustBePerson(a);
  const v = z.object({ name: line("Your name", 80), phone: maybe(20), city: maybe(60), handle: z.string().trim().toLowerCase().refine((h) => h === "" || /^[a-z0-9-]{3,30}$/.test(h), "Use 3 to 30 letters, numbers or hyphens."), bio: maybe(280), link: maybeLink, skills: maybe(200), isPublic: tick, marketingOptIn: tick }).parse(f);
  if (v.isPublic && !v.handle) throw new UserError("Choose a handle first. It becomes the address of your page.", "handle");
  if (v.isPublic && !a.verified) throw new UserError("Open the link in one of our emails first, so we know this address is yours.");
  const skills = [...new Set(v.skills.split(",").map((x) => x.trim().slice(0, 30)).filter(Boolean))].slice(0, 8);
  await asActor(a, async (tx) => {
    const [before] = await tx.select().from(profiles).where(eq(profiles.id, me));
    try { await tx.transaction((t) => t.update(profiles).set({ name: v.name, phone: v.phone || null, city: v.city || null, handle: v.handle || null, bio: v.bio || null, link: v.link || null, isPublic: v.isPublic, marketingOptIn: v.marketingOptIn, updatedAt: new Date() }).where(eq(profiles.id, me))); }
    catch (e) { if (String((e as { cause?: unknown }).cause ?? e).includes("profiles_handle")) throw new UserError("Somebody already uses that handle.", "handle"); throw e; }
    await tx.delete(profileSkills).where(eq(profileSkills.profileId, me));
    if (skills.length) await tx.insert(profileSkills).values(skills.map((skill) => ({ profileId: me, skill })));
    const changed = [["public_profile", before!.isPublic, v.isPublic], ["marketing", before!.marketingOptIn, v.marketingOptIn]] as const;
    for (const [kind, was, now] of changed) if (was !== now) await tx.insert(consents).values({ profileId: me, kind, granted: now, version: POLICY_VERSION });
  });
})(s, d);
/** One partner, one tick, one record. Nothing is shared without it. */
export const partnerConsentAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(), me = mustBePerson(a), partnerId = uuid.parse(f.partnerId), eventId = ev(f), granted = f.granted === "yes";
  await asSystem(async (tx) => {
    const [p] = await tx.select({ id: partners.id }).from(sponsorships).innerJoin(partners, eq(partners.id, sponsorships.partnerId)).where(and(eq(sponsorships.eventId, eventId), eq(partners.id, partnerId), eq(partners.isPublic, true)));
    if (!p) throw new NotAllowed();
    await tx.insert(consents).values({ profileId: me, eventId, partnerId, kind: "partner_share", granted, version: POLICY_VERSION });
  });
  return { message: granted ? "Shared. You can take this back at any time." : "Taken back. They will not be in any new list." };
})(s, d);

export const signOutAction = async (_: ActionState, _f: FormData): A => run(async () => { const t = (await cookies()).get(COOKIE)?.value; if (t) await endSession(t); await clearSessionCookie(); redirect("/"); });
export const deleteAccountAction = async (_: ActionState, f: FormData): A => run(async () => {
  if (f.get("confirm") !== "delete") throw new UserError("Type the word delete to confirm.", "confirm");
  await deleteAccount(await getActor()); await clearSessionCookie(); redirect("/signin");
});

/* ---- Teams ---- */
export const createTeamAction = async (s: ActionState, d: FormData): A => act(async (f) => { await createTeam(await getActor(), ev(f), line("Team name", 50).parse(f.name)); return { message: "Team created. Share the invite code below." }; })(s, d);
export const joinTeamAction = async (s: ActionState, d: FormData): A => act(async (f) => { await limit("invite", 10, 600); await joinTeam(await getActor(), ev(f), line("Invite code", 12).parse(f.code)); return { message: "You are on the team." }; })(s, d);
export const leaveTeamAction = async (s: ActionState, d: FormData): A => act(async (f) => { await leaveTeam(await getActor(), ev(f)); return { message: "You have left the team." }; })(s, d);
export const renewInviteAction = async (s: ActionState, d: FormData): A => act(async (f) => { await renewInvite(await getActor(), uuid.parse(f.teamId)); return { message: "New code made. The old one no longer works." }; })(s, d);
export const postAction = async (s: ActionState, d: FormData): A => act(async (f) => { const v = z.object({ offers: line("What you bring", 160), wants: line("What you need", 160), idea: maybe(280) }).parse(f); await savePost(await getActor(), ev(f), v); return { message: "You are on the board." }; })(s, d);
export const removePostAction = async (s: ActionState, d: FormData): A => act(async (f) => { await removePost(await getActor(), ev(f)); return { message: "You are off the board." }; })(s, d);
export const messageAction = async (s: ActionState, d: FormData): A => act(async (f) => { await limit("message", 12, 3600); await messagePerson(await getActor(), ev(f), uuid.parse(f.to), line("A message", 800).parse(f.message)); return { message: "Sent. Their reply comes to your email, through this site." }; })(s, d);

/* ---- Submission ---- */
const draft = z.object({ title: maybe(80), summary: maybe(160), description: maybe(6000), trackId: maybeId, challengeId: maybeId, demoUrl: maybeLink, repoUrl: maybeLink, videoUrl: maybeLink, existedBefore: maybe(1000), aiUse: maybe(1000), wantsStage: tick });
export const submitProjectAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const r = await saveProject(await getActor(), uuid.parse(f.projectId), draft.parse(f), true);
  return { message: r.submitted ? "Submitted. You can keep editing until the deadline." : "Saved." };
})(s, d);
/** Saves each valid field on its own, so one half-typed link never loses the rest of the draft. */
export async function autosaveAction(projectId: string, values: Record<string, string>): Promise<{ ok: boolean; at?: string; message?: string }> {
  let at = "";
  const r = await run(async () => {
    await limit("autosave", 400, 600);
    const good: Record<string, unknown> = {};
    for (const [k, shape] of Object.entries(draft.shape)) { if (!(k in values)) continue; const p = shape.safeParse(values[k]); if (p.success) good[k] = p.data; }
    at = (await saveProject(await getActor(), uuid.parse(projectId), good, false)).savedAt.toISOString();
  });
  return { ok: !!r.ok, at, message: r.message };
}
export const screenshotAction = async (s: ActionState, d: FormData): A => act(async (f, raw) => {
  await limit("upload", 20, 600);
  const file = raw.get("file"), projectId = uuid.parse(f.projectId), a = await getActor();
  if (!(file instanceof File) || !file.size) throw new UserError("Choose an image first.", "file");
  const alt = line("A short description", 160).parse(f.alt);
  await saveProject(a, projectId, {}, false);
  const stored = await storeImage(projectId, file);
  try { await addScreenshot(a, projectId, { ...stored, alt }); } catch (e) { await deleteImage(stored.path); throw e; }
  return { message: "Screenshot added." };
})(s, d);
export const removeShotAction = async (s: ActionState, d: FormData): A => act(async (f) => { const path = await removeScreenshot(await getActor(), uuid.parse(f.id)); if (path) await deleteImage(path); return { message: "Screenshot removed." }; })(s, d);

/* ---- At the event ---- */
export const pledgeAction = async (s: ActionState, d: FormData): A => act(async (f) => { await savePledge(await getActor(), ev(f), z.string().trim().min(5, "Write one full sentence.").max(200, "One sentence, under 200 characters.").parse(f.body)); return { message: "Your pledge is on the wall." }; })(s, d);
export const doublesAction = async (s: ActionState, d: FormData): A => act(async (f) => { const join = f.join === "yes"; await toggleDoubles(await getActor(), ev(f), join); return { message: join ? "You are in the draw. Meet at court three." : "You are out of the draw." }; })(s, d);
export const tableAction = async (s: ActionState, d: FormData): A => act(async (f) => { const v = z.object({ title: line("A title", 90), spot: maybe(60), startsAt: when }).parse(f); await addTable(await getActor(), ev(f), v); return { message: "Your table is on the page." }; })(s, d);
export const removeTableAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(), id = uuid.parse(f.id);
  await (isStaff(a, ev(f)) ? asSystem((tx) => tx.delete(openTables).where(and(eq(openTables.id, id), eq(openTables.eventId, ev(f))))) : asActor(a, (tx) => tx.delete(openTables).where(eq(openTables.id, id))));
  return { message: "Table removed." };
})(s, d);
export const bookMentorAction = async (s: ActionState, d: FormData): A => act(async (f) => { await bookMentor(await getActor(), ev(f), uuid.parse(f.slotId), line("One question", 300).parse(f.question)); return { message: "Booked. Bring the question and the code." }; })(s, d);
export const closeBookingAction = async (s: ActionState, d: FormData): A => act(async (f) => { await closeBooking(await getActor(), ev(f), uuid.parse(f.id), f.status === "done" ? "done" : "cancelled"); return { message: "Done. You can book another slot." }; })(s, d);
export const helpAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  await limit("help", 10, 600);
  const v = z.object({ kind: z.enum(["help", "medical", "conduct", "facility"]), location: maybe(120), body: line("A few words", 2000), contactOk: tick }).parse(f);
  await reportIncident(await getActor(), ev(f), v);
  return { message: "The safety contacts have your report. If anyone is in danger, call 112 now." };
})(s, d);
export const claimShiftAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const a = await getActor(), me = mustBePerson(a), shiftId = uuid.parse(f.shiftId);
  await asSystem(async (tx) => {
    const [x] = await tx.select().from(crewShifts).where(eq(crewShifts.id, shiftId)).for("update");
    if (!x || (!isStaff(a, x.eventId) && !hasRole(a, x.eventId, "volunteer", "mentor", "judge", "safety"))) throw new NotAllowed();
    const claims = await tx.select().from(crewShiftClaims).where(eq(crewShiftClaims.shiftId, shiftId));
    if (f.drop === "yes") { await tx.delete(crewShiftClaims).where(and(eq(crewShiftClaims.shiftId, shiftId), eq(crewShiftClaims.profileId, me))); return; }
    if (claims.length >= x.people) throw new UserError("That shift is full.");
    await tx.insert(crewShiftClaims).values({ shiftId, profileId: me }).onConflictDoNothing();
  });
  return { message: f.drop === "yes" ? "You are off that shift." : "The shift is yours. Thank you." };
})(s, d);
