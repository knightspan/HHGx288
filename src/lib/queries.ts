import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { cache } from "react";
import { signedUrl } from "../adapters/storage";
import { asSystem, asVisitor } from "../db/client";
import { awards, challenges, eventPeople, events, faqs, partners, profiles, projectMedia, projects, registrations, applications, sessions, sponsorships, teamMembers, teams, tracks } from "../db/schema";
import type { EventStatus } from "./domain/event-state";

const PUBLIC_PARTNER = { id: partners.id, name: partners.name, website: partners.website, logoUrl: partners.logoUrl };
export const listEvents = cache(() => asVisitor((tx) => tx.select().from(events).orderBy(asc(events.startsAt))));
export type PublicEvent = Awaited<ReturnType<typeof listEvents>>[number];

/** Partners appear only when their money is committed and an organiser has marked them public. */
/** Logos live in private storage, so each page asks for a fresh signed link. */
export const logoLink = (path: string | null) => (path ? signedUrl(path, 86_400) : null);
export const eventPartners = cache((eventId: string) => asSystem((tx) => tx.select({ ...PUBLIC_PARTNER, packageName: sponsorships.packageName }).from(sponsorships).innerJoin(partners, eq(partners.id, sponsorships.partnerId))
  .where(and(eq(sponsorships.eventId, eventId), eq(partners.isPublic, true), inArray(sponsorships.stage, ["committed", "paid"]))).orderBy(desc(sponsorships.amountPaise))));

export const getEvent = cache(async (slug: string) => {
  const found = await asVisitor(async (tx) => {
    const [event] = await tx.select().from(events).where(eq(events.slug, slug));
    if (!event) return null;
    const of = (t: { eventId: AnyPgColumn }) => eq(t.eventId, event.id);
    return {
      event,
      tracks: await tx.select().from(tracks).where(of(tracks)).orderBy(tracks.sort),
      sessions: await tx.select().from(sessions).where(of(sessions)).orderBy(sessions.startsAt),
      people: await tx.select().from(eventPeople).where(of(eventPeople)).orderBy(eventPeople.sort),
      faqs: await tx.select().from(faqs).where(eq(faqs.eventId, event.id)).orderBy(faqs.sort),
      challenges: await tx.select().from(challenges).where(of(challenges)),
    };
  });
  return found && { ...found, partners: await eventPartners(found.event.id) };
});
/** How many places are taken. A number, never names. */
export const placesTaken = (e: PublicEvent) => asSystem(async (tx) => e.settings.entry === "rsvp"
  ? (await tx.select({ n: count() }).from(registrations).where(and(eq(registrations.eventId, e.id), inArray(registrations.status, ["confirmed", "checked_in", "offered"]))))[0]!.n
  : (await tx.select({ n: count() }).from(applications).where(and(eq(applications.eventId, e.id), inArray(applications.status, ["confirmed", "checked_in"]))))[0]!.n);

const OVER: EventStatus[] = ["ended", "archived"];
const cards = (where: ReturnType<typeof and>) => asSystem(async (tx) => {
  const rows = await tx.select({ id: projects.id, slug: projects.slug, title: projects.title, summary: projects.summary, team: teams.name, track: tracks.name, event: events.title, eventSlug: events.slug, published: events.resultsPublishedAt })
    .from(projects).innerJoin(teams, eq(teams.id, projects.teamId)).innerJoin(events, eq(events.id, projects.eventId)).leftJoin(tracks, eq(tracks.id, projects.trackId))
    .where(and(isNotNull(projects.submittedAt), inArray(events.status, OVER), where)).orderBy(projects.title);
  const won = rows.length ? await tx.select().from(awards).where(inArray(awards.projectId, rows.map((r) => r.id))).orderBy(awards.sort) : [];
  return rows.map((r) => ({ ...r, awards: r.published ? won.filter((a) => a.projectId === r.id) : [] })).sort((a, b) => b.awards.length - a.awards.length);
});
export const eventProjects = (eventId: string) => cards(eq(projects.eventId, eventId));

export const getProject = cache((slug: string) => asSystem(async (tx) => {
  const [row] = await tx.select({ p: projects, e: events, team: teams, track: tracks.name, challenge: challenges.title }).from(projects).innerJoin(events, eq(events.id, projects.eventId)).innerJoin(teams, eq(teams.id, projects.teamId))
    .leftJoin(tracks, eq(tracks.id, projects.trackId)).leftJoin(challenges, eq(challenges.id, projects.challengeId)).where(eq(projects.slug, slug));
  if (!row?.p.submittedAt || !OVER.includes(row.e.status)) return null;
  return {
    ...row,
    members: await tx.select({ name: profiles.name, handle: sql<string | null>`case when ${profiles.isPublic} then ${profiles.handle} end` }).from(teamMembers).innerJoin(profiles, eq(profiles.id, teamMembers.profileId)).where(eq(teamMembers.teamId, row.team.id)),
    media: await tx.select().from(projectMedia).where(eq(projectMedia.projectId, row.p.id)),
    awards: row.e.resultsPublishedAt ? await tx.select().from(awards).where(eq(awards.projectId, row.p.id)).orderBy(awards.sort) : [],
  };
}));
export type Builder = { id: string; handle: string; name: string; city: string | null; bio: string | null; link: string | null; skills: string[] };
export const listBuilders = cache(() => asVisitor((tx) => tx.execute<Builder>(sql`select * from app.builders()`)).then((r) => [...r]));
export const builderProjects = (profileId: string) => cards(inArray(projects.teamId, sql`(select team_id from team_members where profile_id = ${profileId})`));

/** The homepage follows the next house, then falls back to the approved copy without dates. */
export const homeData = cache(async () => {
  const all = await listEvents();
  const upcoming = all.filter((e) => ["announced", "open", "closed", "live"].includes(e.status));
  const house = upcoming.find((e) => e.type === "house");
  return { upcoming, house: house ? await getEvent(house.slug) : null };
});
