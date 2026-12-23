import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { asActor, asSystem } from "../db/client";
import { announcements, doublesEntries, eventPrivate, judgeAssignments, mentorBookings, mentorSlots, openTables, pledges, profiles, projects, registrations, teamMembers, teams } from "../db/schema";
import { type Actor, isStaff } from "./actor";
import { bracket, champion } from "./domain/doubles";
import type { PublicEvent } from "./queries";

/** Everything on the live page. Reads go through row-level security; names are added only for people who hold a place or a role. */
export async function liveData(a: Actor, e: PublicEvent) {
  const own = await asActor(a, async (tx) => ({
    news: await tx.select().from(announcements).where(eq(announcements.eventId, e.id)).orderBy(desc(announcements.createdAt)).limit(12),
    inside: (await tx.select().from(eventPrivate).where(eq(eventPrivate.eventId, e.id)))[0] ?? null,
    reg: a.profileId ? (await tx.select().from(registrations).where(and(eq(registrations.eventId, e.id), eq(registrations.profileId, a.profileId))))[0] ?? null : null,
    pledges: await tx.select().from(pledges).where(eq(pledges.eventId, e.id)).orderBy(asc(pledges.createdAt)),
    tables: await tx.select().from(openTables).where(eq(openTables.eventId, e.id)).orderBy(asc(openTables.startsAt)),
    slots: await tx.select().from(mentorSlots).where(eq(mentorSlots.eventId, e.id)).orderBy(mentorSlots.startsAt, mentorSlots.room),
  }));
  const belongs = isStaff(a, e.id) || a.roles.some((r) => r.eventId === e.id) || (!!own.reg && ["confirmed", "checked_in"].includes(own.reg.status));
  return asSystem(async (tx) => {
    const teamNames = new Map((await tx.select({ id: teams.id, name: teams.name }).from(teams).where(eq(teams.eventId, e.id))).map((t) => [t.id, t.name]));
    const hosts = belongs && own.tables.length ? new Map((await tx.select({ id: profiles.id, name: profiles.name }).from(profiles).where(inArray(profiles.id, own.tables.map((t) => t.profileId)))).map((p) => [p.id, p.name])) : new Map<string, string>();
    const myTeam = a.profileId ? (await tx.select({ id: teamMembers.teamId }).from(teamMembers).where(and(eq(teamMembers.eventId, e.id), eq(teamMembers.profileId, a.profileId))))[0]?.id ?? null : null;
    const bookings = own.slots.length ? await tx.select().from(mentorBookings).where(and(eq(mentorBookings.eventId, e.id), ne(mentorBookings.status, "cancelled"))) : [];
    const players = e.settings.doubles && belongs ? await tx.select({ id: doublesEntries.profileId, pair: doublesEntries.pair, out: doublesEntries.eliminatedRound, name: profiles.name }).from(doublesEntries).innerJoin(profiles, eq(profiles.id, doublesEntries.profileId)).where(eq(doublesEntries.eventId, e.id)).orderBy(doublesEntries.pair) : [];
    const drawn = players.filter((p) => p.pair !== null), pairName = new Map<number, string>();
    for (const p of drawn) pairName.set(p.pair!, [pairName.get(p.pair!), p.name].filter(Boolean).join(" and "));
    const states = [...pairName.keys()].map((pair) => ({ pair, out: drawn.find((p) => p.pair === pair)!.out }));
    const [judging] = e.settings.judging ? await tx.select({ all: sql<number>`count(*)::int`, done: sql<number>`count(${judgeAssignments.submittedAt})::int` }).from(judgeAssignments).where(eq(judgeAssignments.eventId, e.id)) : [];
    const finalists = await tx.select({ team: teams.name, title: projects.title, order: projects.demoOrder }).from(projects).innerJoin(teams, eq(teams.id, projects.teamId)).where(and(eq(projects.eventId, e.id), eq(projects.isFinalist, true), isNotNull(projects.demoOrder))).orderBy(projects.demoOrder);
    return {
      ...own, belongs, myTeam, judging: judging?.all ? judging : null, finalists,
      pledges: own.pledges.map((p) => ({ id: p.id, body: p.body, kept: p.kept, team: teamNames.get(p.teamId) ?? "" })),
      tables: own.tables.map((t) => ({ ...t, host: hosts.get(t.profileId) ?? null, mine: t.profileId === a.profileId })),
      slots: own.slots.map((s) => { const b = bookings.find((x) => x.slotId === s.id); return { ...s, taken: !!b, booking: b && b.teamId === myTeam ? b : null }; }),
      doubles: { players: players.length, playing: players.some((p) => p.id === a.profileId), pairName, rounds: states.length > 1 ? bracket(states) : [], champion: states.length > 1 ? champion(states) : null },
    };
  });
}
