import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { asSystem, type Tx } from "../../db/client";
import { accessTokens, eventRoles, events, profiles } from "../../db/schema";
import { type Actor, mustBeStaff, type Role, VISITOR } from "../actor";
import { NotAllowed, UserError } from "../errors";
import { newToken, sha256 } from "../tokens";
import { audit } from "./audit";
import { queueEmail } from "./mail";

/* Access modes
   visitor  browse, RSVP, apply. No account.
   guest    opened a private pass link from an email. Sees their own things. No powers, ever.
   member   signed in by email link, Google or GitHub. Can hold any role.
   crew     opened a helper link for one event. Only that event, never organiser or admin. */

const DAY = 86_400_000;
export const cleanEmail = (v: string) => v.trim().toLowerCase();

export async function issueToken(tx: Tx, t: {
  kind: "session" | "pass" | "login" | "crew"; mode: "guest" | "member" | "crew"; profileId: string;
  eventId?: string | null; verified?: boolean; expiresAt: Date; label?: string; createdBy?: string | null;
}): Promise<string> {
  const token = newToken();
  await tx.insert(accessTokens).values({ ...t, tokenHash: sha256(token), eventId: t.eventId ?? null });
  return token;
}

const live = (hash: string, kind: "session" | "pass" | "login" | "crew") => and(eq(accessTokens.tokenHash, hash), eq(accessTokens.kind, kind),
  isNull(accessTokens.revokedAt), gt(accessTokens.expiresAt, sql`now()`));

export async function actorFromSession(token: string | undefined): Promise<Actor> {
  if (!token) return VISITOR;
  return asSystem(async (tx) => {
    const [row] = await tx.select({ s: accessTokens, p: { id: profiles.id, name: profiles.name, email: profiles.email, isAdmin: profiles.isAdmin } })
      .from(accessTokens).innerJoin(profiles, eq(profiles.id, accessTokens.profileId))
      .where(and(live(sha256(token), "session"), isNull(profiles.deletedAt)));
    if (!row) return VISITOR;
    const roles = row.s.mode === "guest" ? [] : await tx.select({ eventId: eventRoles.eventId, role: eventRoles.role }).from(eventRoles).where(eq(eventRoles.profileId, row.p.id));
    return {
      profileId: row.p.id, mode: row.s.mode as Actor["mode"], crewEventId: row.s.mode === "crew" ? row.s.eventId : null,
      name: row.p.name, email: row.p.email, verified: row.s.verified, isAdmin: row.s.mode === "member" && row.p.isAdmin,
      roles: row.s.mode === "crew" ? roles.filter((r) => r.eventId === row.s.eventId && r.role !== "organiser") : roles,
    };
  });
}

export const startSession = (tx: Tx, profileId: string, mode: "guest" | "member" | "crew", o: { verified: boolean; eventId?: string | null; expiresAt?: Date }) =>
  issueToken(tx, { kind: "session", mode, profileId, eventId: o.eventId, verified: o.verified, expiresAt: o.expiresAt ?? new Date(Date.now() + 30 * DAY) });

export const endSession = (token: string) => asSystem((tx) => tx.update(accessTokens).set({ revokedAt: new Date() }).where(eq(accessTokens.tokenHash, sha256(token))));

/* Anyone can type any address into a form. Until its owner opens a link we sent, sessions made from that form are
   "unverified". The moment the owner proves the address, or a second person uses it, those sessions are closed. */
export const dropUnverifiedSessions = (tx: Tx, profileId: string) => tx.update(accessTokens).set({ revokedAt: new Date() })
  .where(and(eq(accessTokens.profileId, profileId), eq(accessTokens.kind, "session"), eq(accessTokens.verified, false), isNull(accessTokens.revokedAt)));

async function markVerified(tx: Tx, profileId: string) {
  await dropUnverifiedSessions(tx, profileId);
  await tx.update(profiles).set({ emailVerifiedAt: sql`coalesce(${profiles.emailVerifiedAt}, now())` }).where(eq(profiles.id, profileId));
}

export interface PersonInput { email: string; name?: string; phone?: string; city?: string }
/** Finds or creates the person behind an email address. Never overwrites what an existing person already told us. */
export async function findOrCreateProfile(tx: Tx, p: PersonInput): Promise<{ id: string; isNew: boolean; name: string }> {
  const email = cleanEmail(p.email);
  const [found] = await tx.select().from(profiles).where(sql`lower(${profiles.email}) = ${email}`);
  if (found) {
    if (found.deletedAt) throw new UserError("This email address cannot be used. Please try another one.", "email");
    await tx.update(profiles).set({
      name: found.name || p.name || "", phone: found.phone ?? p.phone ?? null, city: found.city ?? p.city ?? null, updatedAt: new Date(),
    }).where(eq(profiles.id, found.id));
    return { id: found.id, isNew: false, name: found.name || p.name || "" };
  }
  const [row] = await tx.insert(profiles).values({ email, name: p.name ?? "", phone: p.phone ?? null, city: p.city ?? null }).returning({ id: profiles.id });
  return { id: row!.id, isNew: true, name: p.name ?? "" };
}

/** A reusable private link that goes into emails. It opens the person's own pass and nothing else. */
export const issuePass = (tx: Tx, profileId: string, eventId: string | null, eventEnds?: Date) =>
  issueToken(tx, { kind: "pass", mode: "guest", profileId, eventId, verified: true, expiresAt: new Date(Math.max(Date.now(), eventEnds?.getTime() ?? 0) + 45 * DAY) });

export async function openPass(token: string): Promise<string | null> {
  return asSystem(async (tx) => {
    const [t] = await tx.select().from(accessTokens).where(live(sha256(token), "pass"));
    if (!t) return null;
    await markVerified(tx, t.profileId);
    return startSession(tx, t.profileId, "guest", { verified: true });
  });
}

/* ---- Sign-in by email link (local, or when Supabase is not configured) ---- */
export async function requestLogin(email: string, next: string) {
  await asSystem(async (tx) => {
    const person = await findOrCreateProfile(tx, { email });
    const token = await issueToken(tx, { kind: "login", mode: "member", profileId: person.id, verified: true, expiresAt: new Date(Date.now() + 20 * 60_000) });
    await queueEmail(tx, { template: "sign_in", to: cleanEmail(email), profileId: person.id, path: `/signin/finish?token=${token}&next=${encodeURIComponent(next)}`, vars: {} });
  });
}
export async function finishLogin(token: string): Promise<string | null> {
  return asSystem(async (tx) => {
    const [t] = await tx.update(accessTokens).set({ usedAt: new Date() }).where(and(live(sha256(token), "login"), isNull(accessTokens.usedAt))).returning();
    if (!t) return null;
    await markVerified(tx, t.profileId);
    return startSession(tx, t.profileId, "member", { verified: true });
  });
}
/** Called after Supabase has verified who the person is. */
export async function memberFromIdentity(user: { id: string; email: string; name?: string }): Promise<string> {
  return asSystem(async (tx) => {
    const [linked] = await tx.select({ id: profiles.id }).from(profiles).where(and(eq(profiles.authUserId, user.id), isNull(profiles.deletedAt)));
    const id = linked?.id ?? (await findOrCreateProfile(tx, { email: user.email, name: user.name })).id;
    if (!linked) await tx.update(profiles).set({ authUserId: user.id }).where(eq(profiles.id, id));
    await markVerified(tx, id);
    return startSession(tx, id, "member", { verified: true });
  });
}

/* ---- Crew links ---- */
const CREW_ROLES: readonly Role[] = ["volunteer", "reviewer", "judge", "mentor", "safety"];
export async function createCrewLink(actor: Actor, eventId: string, p: { name: string; email: string; role: Role }): Promise<string> {
  mustBeStaff(actor, eventId);
  if (!CREW_ROLES.includes(p.role)) throw new UserError("Organisers must sign in. Helper links cannot carry that role.", "role");
  return asSystem(async (tx) => {
    const [event] = await tx.select().from(events).where(eq(events.id, eventId));
    if (!event) throw new NotAllowed();
    const person = await findOrCreateProfile(tx, { email: p.email, name: p.name });
    await grantRole(tx, actor, eventId, person.id, p.role);
    const token = await issueToken(tx, {
      kind: "crew", mode: "crew", profileId: person.id, eventId, verified: false, label: p.role,
      expiresAt: new Date(event.endsAt.getTime() + 2 * DAY), createdBy: actor.profileId,
    });
    await audit(tx, actor, "crew_link.created", { eventId, subject: p.name, detail: { role: p.role } });
    return token;
  });
}
export async function grantRole(tx: Tx, actor: Actor, eventId: string, profileId: string, role: Role) {
  try {
    await tx.transaction((s) => s.insert(eventRoles).values({ eventId, profileId, role, grantedBy: actor.profileId }).onConflictDoNothing());
  } catch (e) {
    if (String((e as { cause?: unknown }).cause ?? e).includes("judge_cannot_compete")) throw new UserError("This person is on a team at this event, so they cannot judge it.");
    throw e;
  }
  await audit(tx, actor, "role.granted", { eventId, subject: profileId, detail: { role } });
}
export async function revokeRole(actor: Actor, eventId: string, roleId: string) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    const [r] = await tx.delete(eventRoles).where(and(eq(eventRoles.id, roleId), eq(eventRoles.eventId, eventId))).returning();
    if (!r) throw new NotAllowed();
    await tx.update(accessTokens).set({ revokedAt: new Date() }).where(and(eq(accessTokens.profileId, r.profileId), eq(accessTokens.eventId, eventId),
      sql`${accessTokens.mode} = 'crew'`, isNull(accessTokens.revokedAt)));
    await audit(tx, actor, "role.revoked", { eventId, subject: r.profileId, detail: { role: r.role } });
  });
}
export const peekCrewLink = (token: string) => asSystem(async (tx) => {
  const [r] = await tx.select({ name: profiles.name, title: events.title, role: accessTokens.label }).from(accessTokens)
    .innerJoin(profiles, eq(profiles.id, accessTokens.profileId)).innerJoin(events, eq(events.id, accessTokens.eventId)).where(live(sha256(token), "crew"));
  return r ?? null;
});
export async function openCrewLink(token: string): Promise<{ session: string; expiresAt: Date } | null> {
  return asSystem(async (tx) => {
    const [t] = await tx.select().from(accessTokens).where(live(sha256(token), "crew"));
    if (!t) return null;
    return { session: await startSession(tx, t.profileId, "crew", { verified: true, eventId: t.eventId, expiresAt: t.expiresAt }), expiresAt: t.expiresAt };
  });
}
/** Who a pass link belongs to, without opening it. Lets somebody who is already signed in keep their fuller session. */
export const passOwner = (token: string) => asSystem(async (tx) => (await tx.select({ id: accessTokens.profileId }).from(accessTokens).where(live(sha256(token), "pass")))[0]?.id ?? null);
