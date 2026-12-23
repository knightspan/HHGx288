/* pnpm setup   From a fresh clone to a working local copy with demo data. */
import { copyFileSync, existsSync } from "node:fs";
import { ensureDatabase, localUrl, runMigrations, startLocalPostgres } from "./db";
if (!existsSync(".env.local")) { copyFileSync(".env.example", ".env.local"); console.log("Created .env.local. Everything in it is optional for local work."); }
process.env.DATABASE_URL = localUrl("hhg");
const stop = await startLocalPostgres(); await ensureDatabase("hhg"); await runMigrations(process.env.DATABASE_URL);
const { closeDb } = await import("../src/db/client"); const { seedDemo } = await import("../src/db/seed-demo");
await seedDemo(); await closeDb(); await stop();
console.log("Ready. Run: pnpm dev   then open http://localhost:3000/dev");
process.exit(0);
