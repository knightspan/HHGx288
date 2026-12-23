import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { afterAll } from "vitest";
import { localUrl } from "../../scripts/db";
const name = `hhg_test_${randomBytes(5).toString("hex")}`;
const admin = postgres(localUrl("postgres"), { max: 1, onnotice: () => {} });
/* Copying a template needs nobody connected to it, so parallel files take turns. */
await admin`select pg_advisory_lock(288)`;
await admin.unsafe(`create database "${name}" template hhg_test_template`);
await admin`select pg_advisory_unlock(288)`;
process.env.DATABASE_URL = localUrl(name);
process.env.APP_ENV = "test";
process.env.SITE_URL = "http://127.0.0.1:9";
afterAll(async () => {
  const { closeDb } = await import("../../src/db/client");
  await closeDb();
  await admin.unsafe(`drop database if exists "${name}" with (force)`);
  await admin.end();
});
