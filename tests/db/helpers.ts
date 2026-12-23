import { eq, sql } from "drizzle-orm";
import { asSystem } from "@/db/client";
import { applications, eventRoles, events, goNoGoItems, profiles, registrations } from "@/db/schema";
import type { Actor, Role } from "@/lib/actor";
import { settingsFor } from "@/lib/event-settings";
import { addDefaults } from "@/lib/services/events-admin";
import { rsvp, type RsvpInput } from "@/lib/services/registrations";
import { submitApplication } from "@/lib/services/applications";
import { VISITOR } from "@/lib/actor";

let n = 0;
const HOUR = 3_600_000;
export async function makeEvent(type: "meetup" | "hackathon" | "house", o: Partial<typeof events.$inferInsert> = {}) {
  n++;
  return asSystem(async (tx) => {
    const [e] = await tx.insert(events).values({
      slug: `${type}-${n}-${Math.random().toString(36).slice(2, 8)}`, type, status: "open", title: `Test ${type} ${n}`, capacity: 2,
      startsAt: new Date(Date.now() + 10 * 24 * HOUR), endsAt: new Date(Date.now() + 12 * 24 * HOUR), depositPaise: type === "house" ? 50_000 : 0, settings: settingsFor(type), ...o,
    }).returning();
    await addDefaults(tx, e!.id, type);
    if (type === "house") await tx.update(goNoGoItems).set({ done: true }).where(eq(goNoGoItems.eventId, e!.id));
    return e!;
  });
}
export async function person(name = "Person", o: { admin?: boolean; roles?: [string, Role][] } = {}): Promise<Actor> {
  n++;
  const email = `p${n}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const [p] = await asSystem((tx) => tx.insert(profiles).values({ email, name, phone: "9999999999", city: "Pune", isAdmin: !!o.admin }).returning());
  for (const [eventId, role] of o.roles ?? []) await asSystem((tx) => tx.insert(eventRoles).values({ eventId, profileId: p!.id, role }));
  return { profileId: p!.id, mode: "member", crewEventId: null, name, email, isAdmin: !!o.admin, verified: true, roles: (o.roles ?? []).map(([eventId, role]) => ({ eventId, role })) };
}
export const rsvpInput = (eventId: string, a: Partial<RsvpInput> = {}): RsvpInput => ({ eventId, name: "Asha", email: `x${++n}-${Math.random().toString(36).slice(2, 8)}@example.com`, phone: "9999999999", city: "Pune", building: "A tool", isAdult: true, terms: true, marketing: false, ...a });
export const rsvpAs = (a: Actor, eventId: string) => rsvp(a, rsvpInput(eventId, { name: a.name, email: a.email! }));
export const regOf = async (eventId: string, a: Actor) => (await asSystem((tx) => tx.select().from(registrations).where(sql`${registrations.eventId} = ${eventId} and ${registrations.profileId} = ${a.profileId}`)))[0];
export async function applyAs(a: Actor, eventId: string, o: { needsWaiver?: boolean } = {}) {
  await submitApplication(a, { eventId, name: a.name, email: a.email!, city: "Surat", buildLink: "https://example.com/build", hardPart: "Timing was hard.", willShip: "A smaller one.", teammates: "", needsBed: true, needsWaiver: !!o.needsWaiver, isAdult: true, terms: true, marketing: false });
  return (await asSystem((tx) => tx.select().from(applications).where(sql`${applications.eventId} = ${eventId} and ${applications.profileId} = ${a.profileId}`)))[0]!;
}
export const appRow = async (id: string) => (await asSystem((tx) => tx.select().from(applications).where(eq(applications.id, id))))[0]!;
export { VISITOR };
