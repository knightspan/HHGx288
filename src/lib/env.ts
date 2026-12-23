import { z } from "zod";
import { onThisMachine } from "../db/tls";

const optional = z.string().trim().transform((v) => v || undefined).optional();
const schema = z.object({
  NODE_ENV: z.string().default("development"),
  DATABASE_URL: z.string().default("postgresql://postgres:postgres@127.0.0.1:54388/hhg"),
  SITE_URL: optional,
  APP_SECRET: optional,
  APP_ENV: z.string().trim().transform((v) => v || undefined).pipe(z.enum(["development", "test", "preview", "production"]).optional()).optional(),
  CRON_SECRET: optional,
  NEXT_PUBLIC_SUPABASE_URL: optional, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optional, SUPABASE_SECRET_KEY: optional,
  RESEND_API_KEY: optional, RESEND_WEBHOOK_SECRET: optional,
  EMAIL_FROM: z.string().default("Hacker House Gurgaon <hello@example.com>"),
  EMAIL_REPLY_TO: optional,
  EMAIL_MODE: z.enum(["capture", "live"]).default("capture"),
  RAZORPAY_KEY_ID: optional, RAZORPAY_KEY_SECRET: optional, RAZORPAY_WEBHOOK_SECRET: optional,
  ALLOW_LIVE_PAYMENTS: optional,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optional, TURNSTILE_SECRET_KEY: optional,
  UPSTASH_REDIS_REST_URL: optional, UPSTASH_REDIS_REST_TOKEN: optional,
  SENTRY_DSN: optional,
});

/** Reads the settings and works out what kind of copy this is. A built copy counts as the live site unless it says otherwise,
    and a public copy can never run in development mode. So a forgotten setting never opens the /dev pages to the public. */
export function readEnv(raw: Record<string, string | undefined>) {
  const given = schema.parse(raw);
  /* `vercel dev` also sets VERCEL, but it runs on a laptop. */
  const onVercel = !!raw.VERCEL && raw.VERCEL_ENV !== "development";
  const usual = raw.VERCEL_ENV === "preview" ? "preview" : given.NODE_ENV === "production" || onVercel ? "production" : "development";
  const isPublic = onVercel || (given.NODE_ENV === "production" && !!given.SITE_URL?.startsWith("https:"));
  const local = given.APP_ENV === "development" || given.APP_ENV === "test";
  const APP_ENV = given.APP_ENV && !(isPublic && local) ? given.APP_ENV : usual;
  /* Vercel knows its own address. A localhost value copied from .env.example is ignored there. */
  const own = raw.VERCEL_ENV === "preview" ? raw.VERCEL_BRANCH_URL || raw.VERCEL_URL : raw.VERCEL_PROJECT_PRODUCTION_URL || raw.VERCEL_URL;
  const useOwn = onVercel && !!own && (!given.SITE_URL || onThisMachine(given.SITE_URL));
  const SITE_URL = (useOwn ? `https://${own}` : given.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  /* Turnstile if it has a key. Otherwise Vercel's own check, which needs no account and only runs there. */
  const BOT_CHECK: "turnstile" | "vercel" | "none" = given.TURNSTILE_SECRET_KEY ? "turnstile" : onVercel ? "vercel" : "none";
  return { ...given, APP_ENV, SITE_URL, BOT_CHECK };
}
export type Env = ReturnType<typeof readEnv>;

export const env = readEnv(process.env);
export const isProduction = env.APP_ENV === "production";
/** Only a laptop and the test run may use the built-in stand-ins. */
export const isLocalCopy = env.APP_ENV === "development" || env.APP_ENV === "test";
export const databaseIsLocal = onThisMachine(env.DATABASE_URL);

/** Names of settings that a hosted copy still needs, each with what stops working. Never the values. */
export function missingSettings(e: Env): string[] {
  if (e.APP_ENV === "development" || e.APP_ENV === "test") return [];
  const live = e.APP_ENV === "production", out: string[] = [];
  const need = (ok: unknown, what: string) => { if (!ok) out.push(what); };
  need(!onThisMachine(e.DATABASE_URL), "DATABASE_URL: no page can load");
  need(!onThisMachine(e.SITE_URL), "SITE_URL: links in emails go nowhere");
  need(e.APP_SECRET, "APP_SECRET: private links cannot be made or opened");
  if (live) {
    need(e.CRON_SECRET, "CRON_SECRET: reminders, seat deadlines and data deletion do not run");
    need(e.BOT_CHECK === "vercel" || (e.NEXT_PUBLIC_TURNSTILE_SITE_KEY && e.TURNSTILE_SECRET_KEY), "NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY: the RSVP, application, partner and sign-in forms refuse everybody");
    need(e.NEXT_PUBLIC_SUPABASE_URL && e.SUPABASE_SECRET_KEY, "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY: images cannot be uploaded");
    need(e.EMAIL_MODE === "live" && e.RESEND_API_KEY, "EMAIL_MODE=live and RESEND_API_KEY: emails are recorded, not sent");
    need(e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET && e.RAZORPAY_WEBHOOK_SECRET, "RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET: deposits cannot be paid");
  }
  return out;
}

/* Local work needs no secrets. The built-in one is public on GitHub, so no hosted copy may use it. */
export function appSecret(): string {
  if (env.APP_SECRET) return env.APP_SECRET;
  if (!isLocalCopy) throw new Error("APP_SECRET must be set on a hosted copy.");
  return "local-development-secret-not-for-production";
}
