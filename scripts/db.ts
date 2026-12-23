/* Local Postgres without Docker. `start` keeps it running, `migrate` applies SQL, `reset` wipes the local copy. */
import EmbeddedPostgres from "embedded-postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { existsSync } from "node:fs";
import { connect } from "node:net";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import postgres from "postgres";

export const PORT = 54388;
export const localUrl = (name: string) => `postgresql://postgres:postgres@127.0.0.1:${PORT}/${name}`;

const portOpen = () => new Promise<boolean>((done) => {
  const s = connect(PORT, "127.0.0.1", () => { s.destroy(); done(true); });
  s.on("error", () => done(false));
});

export async function startLocalPostgres(): Promise<() => Promise<void>> {
  if (await portOpen()) return async () => {};
  const dir = resolve(".data/pg");
  const pg = new EmbeddedPostgres({
    databaseDir: dir, user: "postgres", password: "postgres", port: PORT, persistent: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog: () => {}, onError: (m) => m && console.error(String(m)),
  });
  if (!existsSync(resolve(dir, "PG_VERSION"))) await pg.initialise();
  await pg.start();
  return () => pg.stop();
}

export async function ensureDatabase(name: string, fresh = false) {
  const admin = postgres(localUrl("postgres"), { max: 1, onnotice: () => {} });
  try {
    if (fresh) await admin.unsafe(`drop database if exists "${name}" with (force)`);
    const [found] = await admin`select 1 from pg_database where datname = ${name}`;
    if (!found) await admin.unsafe(`create database "${name}"`);
  } finally { await admin.end(); }
}

export async function runMigrations(url: string) {
  const c = postgres(url, { max: 1, onnotice: () => {}, prepare: false });
  try { await migrate(drizzle(c), { migrationsFolder: "./drizzle" }); } finally { await c.end(); }
}

const isLocal = (url: string) => ["127.0.0.1", "localhost"].includes(new URL(url).hostname);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const command = process.argv[2];
  const url = process.env.DATABASE_URL ?? localUrl("hhg");
  if (command === "start") {
    const stop = await startLocalPostgres();
    await ensureDatabase("hhg");
    console.log(`Postgres is ready: ${localUrl("hhg")}`);
    process.on("SIGINT", async () => { await stop(); process.exit(0); });
    setInterval(() => {}, 1 << 30);
  } else if (command === "migrate") {
    const stop = isLocal(url) ? await startLocalPostgres() : async () => {};
    if (isLocal(url)) await ensureDatabase(new URL(url).pathname.slice(1));
    await runMigrations(url);
    console.log("Migrations applied.");
    await stop();
  } else if (command === "reset") {
    if (!isLocal(url)) throw new Error("reset only works on the local database.");
    const stop = await startLocalPostgres();
    await ensureDatabase(new URL(url).pathname.slice(1), true);
    await runMigrations(url);
    console.log("Local database reset. Run pnpm db:seed or pnpm db:seed:demo next.");
    await stop();
  } else console.log("Usage: tsx scripts/db.ts start|migrate|reset");
}
