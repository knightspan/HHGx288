/* pnpm make-admin you@example.com   Gives an email address admin rights. The person still signs in as normal. */
import { sql } from "drizzle-orm";
import { localUrl, startLocalPostgres } from "./db";
const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes("@")) { console.log("Usage: pnpm make-admin you@example.com"); process.exit(1); }
const url = (process.env.DATABASE_URL ??= localUrl("hhg"));
const stop = url.includes("127.0.0.1") ? await startLocalPostgres() : async () => {};
const { asSystem, closeDb } = await import("../src/db/client");
const { auditLog, profiles } = await import("../src/db/schema");
await asSystem(async (tx) => {
  await tx.insert(profiles).values({ email }).onConflictDoNothing();
  const [p] = await tx.update(profiles).set({ isAdmin: true }).where(sql`lower(${profiles.email}) = ${email}`).returning();
  await tx.insert(auditLog).values({ action: "role.admin_granted", subject: p!.id, actorName: "make-admin script" });
});
console.log(`${email} is now an admin.`);
await closeDb(); await stop();
