import { z } from "zod";
import { fromLocalInput } from "./time";

/* Input rules shared by forms and server code. Messages are written for the person filling in the form. */
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
export const line = (label: string, max = 120) => z.string().trim().min(1, `${label} is needed.`).max(max, `Keep this under ${max} characters.`);
export const maybe = (max = 500) => z.string().trim().max(max, `Keep this under ${max} characters.`).default("");
export const email = z.string().trim().max(200).pipe(z.email("Check this email address. It should look like name@example.com."));
export const phone = z.string().trim().transform((v) => v.replace(/[\s()-]/g, "")).pipe(z.string().regex(/^\+?\d{10,14}$/, "Check this phone number. Ten digits is enough for India."));
export const tick = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
export const mustTick = (message: string) => tick.refine((v) => v, message);
/** Only https links are stored, so nothing else can ever be rendered as a link. */
export const httpsLink = z.string().trim().max(500).transform((v) => (v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v))
  .pipe(z.string().refine((v) => { try { const u = new URL(v); return u.protocol === "https:" && u.hostname.includes("."); } catch { return false; } }, "Use a full link that starts with https://"));
export const maybeLink = z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.union([z.literal(""), httpsLink]));
export const upTo = (label: string, max: number) => z.string().trim().min(1, `${label} is needed.`).max(max * 12).refine((v) => words(v) <= max, { error: `Keep this to ${max} words.` });
export const when = z.string().min(1, "Choose a date and time.").refine((v) => !Number.isNaN(fromLocalInput(v).getTime()), "Choose a date and time.").transform(fromLocalInput);
export const maybeWhen = z.string().default("").transform((v) => (v ? fromLocalInput(v) : null));
export const maybeId = z.union([z.literal(""), z.uuid()]).default("").transform((v) => v || null);
export const rupeeAmount = z.coerce.number({ error: "Use a number." }).min(0).max(100_000_000).transform((v) => Math.round(v * 100));
export const whole = (min: number, max: number) => z.coerce.number({ error: "Use a number." }).int("Use a whole number.").min(min, `At least ${min}.`).max(max, `At most ${max}.`);
