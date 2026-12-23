/* pnpm make-admin you@example.com   Gives an email address admin rights and prints a link that signs them in once.
   The link works before email is set up. Treat it like a password: it lasts 20 minutes. */
import { sql } from "drizzle-orm";
import { localUrl, startLocalPostgres } from "./db";
const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes("@")) { console.log("Usage: pnpm make-admin you@example.com"); process.exit(1); }
const url = (process.env.DATABASE_URL ??= localUrl("hhg"));
const stop = url.includes("127.0.0.1") ? await startLocalPostgres() : async () => {};
const { asSystem, closeDb } = await import("../src/db/client");
const { auditLog, profiles } = await import("../src/db/schema");
const { env } = await import("../src/lib/env");
const { issueToken } = await import("../src/lib/services/access");
const token = await asSystem(async (tx) => {
  await tx.insert(profiles).values({ email }).onConflictDoNothing();
  const [p] = await tx.update(profiles).set({ isAdmin: true }).where(sql`lower(${profiles.email}) = ${email}`).returning();
  await tx.insert(auditLog).values({ action: "role.admin_granted", subject: p!.id, actorName: "make-admin script" });
  return issueToken(tx, { kind: "login", mode: "member", profileId: p!.id, verified: true, expiresAt: new Date(Date.now() + 20 * 60_000) });
});
console.log(`${email} is now an admin. To sign in, open this once within 20 minutes:\n${env.SITE_URL}/signin/finish?token=${token}&next=/admin`);
await closeDb(); await stop();
