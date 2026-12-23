import { localUrl, startLocalPostgres } from "./db";
const url = (process.env.DATABASE_URL ??= localUrl("hhg"));
const stop = url.includes("127.0.0.1") ? await startLocalPostgres() : async () => {};
const demo = process.argv.includes("--demo");
const { closeDb } = await import("../src/db/client");
if (demo) await (await import("../src/db/seed-demo")).seedDemo(); else await (await import("../src/db/seed")).seedBase();
console.log(demo ? `Demo data is in. ${url.includes("127.0.0.1") ? "Sign in as demo.admin@example.com; the link appears at /dev/inbox." : "To sign in, run: pnpm make-admin demo.admin@example.com"}` : "Three draft events are in.");
await closeDb(); await stop();
