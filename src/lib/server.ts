import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect, unstable_rethrow } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { z, ZodError } from "zod";
import { isHuman } from "../adapters/bots";
import { reportError } from "../adapters/errors";
import { underLimit } from "../adapters/rate-limit";
import { type Actor, isAnyStaff, isStaff } from "./actor";
import { StateError } from "./domain/application-state";
import { env } from "./env";
import { NotAllowed, UserError } from "./errors";
import { actorFromSession } from "./services/access";
import { drainEmails } from "./services/mail";

export const COOKIE = "hh_session";
export const getActor = cache(async (): Promise<Actor> => actorFromSession((await cookies()).get(COOKIE)?.value));
export async function setSessionCookie(token: string, expires = new Date(Date.now() + 30 * 86_400_000)) {
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: env.SITE_URL.startsWith("https:"), path: "/", expires });
}
export async function clearSessionCookie() { (await cookies()).delete(COOKIE); }
export const clientIp = async () => ((await headers()).get("x-forwarded-for") ?? "local").split(",")[0]!.trim();

/** Pages for a known person. Visitors are sent to sign in, which also explains the no-account route. */
export async function requirePerson(next: string): Promise<Actor & { profileId: string }> {
  const a = await getActor();
  if (!a.profileId) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return a as Actor & { profileId: string };
}
export async function requireStaffPage(eventId: string | null): Promise<Actor> {
  const a = await getActor();
  if (!a.profileId) redirect("/signin?next=/admin");
  if (eventId ? !isStaff(a, eventId) : !isAnyStaff(a)) notFound();
  return a;
}

export interface ActionState { ok?: boolean; message?: string; errors?: Record<string, string>; go?: string; at?: number }
export async function limit(bucket: string, max: number, seconds: number, who?: string) {
  if (!(await underLimit(bucket, who ?? (await clientIp()), max, seconds))) throw new UserError("Too many attempts. Please wait a few minutes and try again.");
}

/** Every form posts through here, so errors are shown the same way and nothing internal leaks. */
export async function run(work: () => Promise<Omit<ActionState, "at"> | void>): Promise<ActionState> {
  /* Registered first, so emails also go out when the action ends in a redirect. */
  after(() => drainEmails().catch((e) => reportError(e, { job: "after-action" })));
  try {
    const r = await work();
    return { ok: true, message: "Saved.", ...r, at: Date.now() };
  } catch (e) {
    unstable_rethrow(e);
    const at = Date.now();
    if (e instanceof UserError) return { ok: false, message: e.message, errors: e.field ? { [e.field]: e.message } : undefined, at };
    if (e instanceof StateError) return { ok: false, message: `${e.message} Reload the page to see where it is now.`, at };
    if (e instanceof ZodError) {
      const errors: Record<string, string> = {};
      for (const i of e.issues) errors[String(i.path[0] ?? "form")] ??= i.message;
      return { ok: false, message: Object.keys(errors).length === 1 ? "Please fix one field below." : `Please fix ${Object.keys(errors).length} fields below.`, errors, at };
    }
    if (e instanceof NotAllowed) return { ok: false, message: "That was not found, or you do not have access to it.", at };
    await reportError(e, { where: "action" });
    return { ok: false, message: "Something went wrong on our side. Nothing was saved. Please try again.", at };
  }
}
export const formData = (f: FormData) => Object.fromEntries([...f.entries()].filter(([k, v]) => !k.startsWith("$ACTION") && typeof v === "string")) as Record<string, string>;
export const uuid = z.uuid("That link is not valid.");

/** Only paths on this site. Stops a link in an email from being turned into a redirect to somewhere else. */
export const safeNext = (v: string | null | undefined, fallback = "/me") => (v && /^\/(?![/\\])[\w\-/.?=&%#~]*$/.test(v) ? v : fallback);
/** For forms that visitors can use. A new page that uses this must also be listed in instrumentation-client.ts. */
export async function mustBeHuman(form: FormData) {
  if (!(await isHuman(String(form.get("cf-turnstile-response") ?? "") || null, await clientIp()))) throw new UserError("We could not confirm that you are human. Please try again.");
}
