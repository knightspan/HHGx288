/* pnpm test:e2e   Builds the app, starts it with its own fresh database, and runs the browser tests.
   Add --no-build to reuse the last build. Anything else goes to Playwright, for example: pnpm test:e2e --no-build rsvp */
import { type ChildProcess, spawn } from "node:child_process";
import { ensureDatabase, localUrl, runMigrations, startLocalPostgres } from "./db";
const args = process.argv.slice(2), build = !args.includes("--no-build"), rest = args.filter((a) => a !== "--no-build"), url = "http://localhost:3100";
process.env.DATABASE_URL = localUrl("hhg_e2e");
/* Set, not removed: a key in .env.local must never reach a test run. */
const env = { ...process.env, APP_ENV: "test", SITE_URL: url, EMAIL_MODE: "capture", ...Object.fromEntries(["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET", "RESEND_API_KEY", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY", "UPSTASH_REDIS_REST_URL", "SENTRY_DSN", "CRON_SECRET"].map((k) => [k, ""])) } as NodeJS.ProcessEnv;
const node = (file: string, a: string[], stdio: "inherit" | "ignore" = "inherit") => spawn(process.execPath, [file, ...a], { stdio, env });
const done = (p: ChildProcess) => new Promise<number>((r) => p.on("exit", (c) => r(c ?? 1)));
const next = "node_modules/next/dist/bin/next";
let server: ChildProcess | undefined, stop = async () => {}, code = 1;
try {
  stop = await startLocalPostgres();
  const seed = (async () => { await ensureDatabase("hhg_e2e", true); await runMigrations(process.env.DATABASE_URL!); Object.assign(process.env, { APP_ENV: "test" }); const { seedDemo } = await import("../src/db/seed-demo"); await seedDemo(); await (await import("../src/db/client")).closeDb(); })();
  if (build && (await done(node(next, ["build"]))) !== 0) throw new Error("The build failed.");
  await seed;
  server = node(next, ["start", "-p", "3100"]);
  for (let i = 0; ; i++) { if (await fetch(`${url}/api/health`).then((r) => r.ok, () => false)) break; if (i > 60) throw new Error("The server did not start."); await new Promise((r) => setTimeout(r, 500)); }
  code = await done(node("node_modules/@playwright/test/cli.js", ["test", ...rest]));
} catch (e) { console.error(e); } finally { server?.kill(); await stop(); }
process.exit(code);
