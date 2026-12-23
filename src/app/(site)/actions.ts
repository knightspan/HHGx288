"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { asSystem } from "@/db/client";
import { partnerEnquiries } from "@/db/schema";
import { UserError } from "@/lib/errors";
import { email, formData, limit, line, maybe, maybeLink, mustBeHuman, mustTick, phone, run, safeNext, setSessionCookie, tick, upTo, httpsLink, uuid, getActor, type ActionState } from "./action-kit";
import { requestLogin, finishLogin, openCrewLink } from "@/lib/services/access";
import { submitApplication } from "@/lib/services/applications";
import { unsubscribe } from "@/lib/services/privacy";
import { rsvp } from "@/lib/services/registrations";

const eventRef = { eventId: uuid, slug: z.string().regex(/^[a-z0-9-]+$/) };
const terms = mustTick("Please read and accept these before you continue.");
const checkEmail = "Check your email. This address is already known to us, so we sent the private link there instead of opening it here.";

const rsvpForm = z.object({
  ...eventRef, name: line("Your name", 80), email, phone, city: line("Your city", 60), building: line("One line on what you are building", 160),
  isAdult: tick, terms, marketing: tick, demoTitle: maybe(90), demoSummary: maybe(320), demoLink: maybeLink,
}).superRefine((v, c) => {
  if (v.demoTitle && !v.demoSummary) c.addIssue({ code: "custom", path: ["demoSummary"], message: "Describe your demo in two sentences." });
  if (!v.demoTitle && (v.demoSummary || v.demoLink)) c.addIssue({ code: "custom", path: ["demoTitle"], message: "Give your demo a title, or clear the other demo fields." });
});
export const rsvpAction = async (_: ActionState, f: FormData): Promise<ActionState> => run(async () => {
  await limit("entry", 12, 600); await mustBeHuman(f);
  const v = rsvpForm.parse(formData(f));
  const r = await rsvp(await getActor(), { ...v, demo: v.demoTitle ? { title: v.demoTitle, summary: v.demoSummary, link: v.demoLink } : null });
  if (r.session) await setSessionCookie(r.session);
  if (r.outcome === "check_email") return { message: checkEmail };
  redirect(`/me/${v.slug}?done=${r.outcome}`);
});

const applyForm = z.object({
  ...eventRef, buildLink: httpsLink, hardPart: upTo("What was hard about it", 80), willShip: upTo("What you will ship", 80), teammates: maybe(200),
  name: line("Your name", 80), email, city: line("Your city", 60), needsBed: tick, needsWaiver: tick, isAdult: mustTick("This event runs overnight, so it is for people aged 18 or over."), terms, marketing: tick,
});
export const applyAction = async (_: ActionState, f: FormData): Promise<ActionState> => run(async () => {
  await limit("entry", 12, 600); await mustBeHuman(f);
  const v = applyForm.parse(formData(f));
  const r = await submitApplication(await getActor(), v);
  if (r.session) await setSessionCookie(r.session);
  if (r.outcome === "check_email") return { message: checkEmail };
  redirect(`/me/${v.slug}?done=applied`);
});

export const enquiryAction = async (_: ActionState, f: FormData): Promise<ActionState> => run(async () => {
  await limit("enquiry", 5, 3600); await mustBeHuman(f);
  const v = z.object({ company: line("Company", 100), name: line("Your name", 80), email, packageName: maybe(60), message: line("A short message", 1500), privacy: mustTick("Please confirm that we may reply to you.") }).parse(formData(f));
  const { privacy: _p, ...row } = v;
  await asSystem((tx) => tx.insert(partnerEnquiries).values(row));
  return { message: "Thank you. An organiser will reply by email." };
});

export const signInAction = async (_: ActionState, f: FormData): Promise<ActionState> => run(async () => {
  await limit("signin", 8, 900);
  const v = z.object({ email, next: z.string().default("") }).parse(formData(f));
  await limit("signin-address", 4, 900, v.email.toLowerCase());
  await mustBeHuman(f);
  await requestLogin(v.email, safeNext(v.next));
  /* The same answer for every address, so nobody can test who has an account. */
  return { message: "Check your email. The link works once and lasts 20 minutes." };
});
export const finishSignInAction = async (_: ActionState, f: FormData): Promise<ActionState> => run(async () => {
  await limit("signin-finish", 20, 600);
  const v = formData(f), session = await finishLogin(v.token ?? "");
  if (!session) throw new UserError("This link has been used or has expired. Ask for a new one below.");
  await setSessionCookie(session);
  redirect(safeNext(v.next));
});
export const openCrewAction = async (_: ActionState, f: FormData): Promise<ActionState> => run(async () => {
  await limit("crew-link", 20, 600);
  const s = await openCrewLink(String(f.get("token") ?? ""));
  if (!s) throw new UserError("This helper link has expired or was withdrawn. Ask the organiser for a new one.");
  await setSessionCookie(s.session, s.expiresAt);
  redirect("/work");
});
export const unsubscribeAction = async (_: ActionState, f: FormData): Promise<ActionState> => run(async () => {
  const v = formData(f);
  if (!uuid.safeParse(v.p).success || !(await unsubscribe(v.p!, v.s ?? ""))) throw new UserError("This unsubscribe link is not complete. Open it again from the email.");
  return { message: "Done. You will not get event news from us. Emails about a place you hold still arrive." };
});
