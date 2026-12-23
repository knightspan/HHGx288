/* pnpm dev   Starts the local database if there is no DATABASE_URL, applies migrations, then runs Next.js. */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { ensureDatabase, localUrl, runMigrations, startLocalPostgres } from "./db";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
let stop = async () => {};
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = localUrl("hhg");
  stop = await startLocalPostgres(); await ensureDatabase("hhg"); await runMigrations(process.env.DATABASE_URL);
}
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)], { stdio: "inherit", env: process.env });
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => next.kill(s));
next.on("exit", async (code) => { await stop(); process.exit(code ?? 0); });
