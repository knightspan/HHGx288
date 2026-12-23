import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { asSystem } from "../../db/client";
import { applications, bedAssignments, certificates, consents, events, feedback, logistics, payments, profiles, profileSkills, projects, registrations, teamMembers, teamPosts, tickets } from "../../db/schema";
import { type Actor, mustBePerson } from "../actor";
import { UserError } from "../errors";
import { sameText, hmac } from "../tokens";
import { audit } from "./audit";
import { lockEvent, offerNext } from "./registrations";

/** Everything we hold about a person, as one file. */
export async function exportMyData(actor: Actor) {
  const me = mustBePerson(actor);
  return asSystem(async (tx) => {
    const mine = <T extends { profileId: unknown }>(t: T) => t;
    const [profile] = await tx.select().from(profiles).where(eq(profiles.id, me));
    return {
      exportedAt: new Date().toISOString(), profile,
      skills: await tx.select().from(profileSkills).where(eq(mine(profileSkills).profileId, me)),
      consents: await tx.select().from(consents).where(eq(consents.profileId, me)),
      registrations: await tx.select().from(registrations).where(eq(registrations.profileId, me)),
      applications: await tx.select().from(applications).where(eq(applications.profileId, me)),
      logistics: await tx.select().from(logistics).where(eq(logistics.profileId, me)),
      beds: await tx.select().from(bedAssignments).where(eq(bedAssignments.profileId, me)),
      projects: await tx.select({ project: projects }).from(projects).innerJoin(teamMembers, eq(teamMembers.teamId, projects.teamId)).where(eq(teamMembers.profileId, me)),
      payments: await tx.select().from(payments).where(eq(payments.profileId, me)),
      feedback: await tx.select().from(feedback).where(eq(feedback.profileId, me)),
      certificates: await tx.select().from(certificates).where(eq(certificates.profileId, me)),
    };
  });
}

/** Removes the person and keeps only what accounts require: that a payment or refund happened. */
export async function deleteAccount(actor: Actor) {
  const me = mustBePerson(actor);
  if (!actor.verified) throw new UserError("Open the link in one of our emails first, so we know this address is yours.");
  await asSystem(async (tx) => {
    const held = await tx.select().from(payments).where(and(eq(payments.profileId, me), inArray(payments.status, ["paid", "refund_due", "refunding"])));
    if (held.length) throw new UserError("We still hold a deposit for you. It has to be refunded before the account can be deleted. Please write to us if this is urgent.");
    const upcoming = await tx.select().from(registrations).where(and(eq(registrations.profileId, me), inArray(registrations.status, ["confirmed", "offered", "waitlisted", "pending"])));
    for (const r of upcoming) {
      const e = await lockEvent(tx, r.eventId);
      await tx.delete(registrations).where(eq(registrations.id, r.id));
      await offerNext(tx, e);
    }
    for (const t of [logistics, consents, feedback, teamPosts, profileSkills, applications, tickets, registrations, certificates]) await tx.delete(t).where(eq(t.profileId, me));
    await tx.execute(sql`update email_log set to_email = 'deleted', body = '', action_url = null, profile_id = null, status = case when status = 'queued' then 'failed' else status end where profile_id = ${me}`);
    await tx.execute(sql`delete from access_tokens where profile_id = ${me}`);
    await tx.update(profiles).set({ email: `deleted-${me}@deleted.invalid`, name: "Deleted person", phone: null, city: null, handle: null, bio: null, link: null, isPublic: false, isAdmin: false, marketingOptIn: false, authUserId: null, deletedAt: new Date() }).where(eq(profiles.id, me));
    await tx.execute(sql`delete from event_roles where profile_id = ${me}`);
    await audit(tx, null, "account.deleted", { subject: me });
  });
}

/** Health, access and emergency details go 30 days after the event ends. */
export async function purgeSensitive(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - 30 * 86_400_000);
  return asSystem(async (tx) => {
    const old = await tx.select({ id: events.id }).from(events).where(lt(events.endsAt, cutoff));
    if (!old.length) return 0;
    const gone = await tx.update(logistics).set({ allergies: null, accessNeeds: null, emergencyContact: null, purgedAt: now })
      .where(and(inArray(logistics.eventId, old.map((e) => e.id)), isNull(logistics.purgedAt))).returning({ id: logistics.id });
    if (gone.length) await audit(tx, null, "privacy.purged", { detail: { records: gone.length } });
    return gone.length;
  });
}
export async function unsubscribe(profileId: string, signature: string): Promise<boolean> {
  if (!sameText(hmac(`unsubscribe:${profileId}`), signature)) return false;
  await asSystem(async (tx) => {
    await tx.update(profiles).set({ marketingOptIn: false }).where(eq(profiles.id, profileId));
    await tx.insert(consents).values({ profileId, kind: "marketing", granted: false, version: "unsubscribe-link" });
  });
  return true;
}
