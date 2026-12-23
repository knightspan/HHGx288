import { ensureDatabase, localUrl, runMigrations, startLocalPostgres } from "../../scripts/db";
/* One migrated template. Each test file copies it, so files run side by side without seeing each other. */
export default async function setup() {
  const stop = await startLocalPostgres();
  await ensureDatabase("hhg_test_template", true);
  await runMigrations(localUrl("hhg_test_template"));
  return stop;
}
