import { z } from "zod";

const optional = z.string().trim().transform((v) => v || undefined).optional();
const schema = z.object({
  NODE_ENV: z.string().default("development"),
  DATABASE_URL: z.string().default("postgresql://postgres:postgres@127.0.0.1:54388/hhg"),
  SITE_URL: z.string().default("http://localhost:3000"),
  APP_SECRET: optional,
  APP_ENV: z.enum(["development", "test", "preview", "production"]).default("development"),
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

export const env = schema.parse(process.env);
export const isProduction = env.APP_ENV === "production";

/* Local work needs no secrets. Production refuses to run on the built-in one. */
export function appSecret(): string {
  if (env.APP_SECRET) return env.APP_SECRET;
  if (isProduction) throw new Error("APP_SECRET must be set in production");
  return "local-development-secret-not-for-production";
}
