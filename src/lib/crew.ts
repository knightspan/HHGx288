import "server-only";
import { notFound, redirect } from "next/navigation";
import { type Actor, hasRole, isStaff, type Role } from "./actor";
import { getEvent, type PublicEvent } from "./queries";
import { asSystem } from "../db/client";
import { eq } from "drizzle-orm";
import { events } from "../db/schema";
import { getActor } from "./server";
/** Opens a crew page for people who hold one of these roles at this event. Everyone else sees "not found". */
export async function crewPage(slug: string, roles: Role[], o: { staff?: boolean } = {}): Promise<{ a: Actor & { profileId: string }; e: PublicEvent }> {
  const a = await getActor();
  if (!a.profileId) redirect(`/signin?next=/work/${slug}`);
  /* Crew prepare before an event is announced, so drafts resolve here too. */
  const e = (await getEvent(slug))?.event ?? (await asSystem((tx) => tx.select().from(events).where(eq(events.slug, slug))))[0];
  if (!e || !(hasRole(a, e.id, ...roles) || (o.staff !== false && isStaff(a, e.id)))) notFound();
  return { a: a as Actor & { profileId: string }, e };
}
