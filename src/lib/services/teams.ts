import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { asActor, asSystem, type Tx } from "../../db/client";
import { applications, events, profiles, projectMedia, projects, registrations, teamInvites, teamMembers, teamPosts, teams, tracks, challenges } from "../../db/schema";
import { type Actor, mustBePerson, mustBeStaff } from "../actor";
import { NotAllowed, UserError } from "../errors";
import { stamp } from "../time";
import { newToken, readableCode, slugify } from "../tokens";
import { audit } from "./audit";
import { type EventRow, lockEvent, mailPerson } from "./registrations";

async function mustHavePlace(tx: Tx, eventId: string, profileId: string) {
  const [r] = await tx.select().from(registrations).where(and(eq(registrations.eventId, eventId), eq(registrations.profileId, profileId), inArray(registrations.status, ["confirmed", "checked_in"])));
  if (!r) throw new UserError("You need a confirmed place at this event before you can join a team.");
}
async function addMember(tx: Tx, eventId: string, teamId: string, profileId: string) {
  try { await tx.transaction((s) => s.insert(teamMembers).values({ eventId, teamId, profileId })); }
  catch (e) {
    const why = String((e as { cause?: unknown }).cause ?? e);
    if (why.includes("judge_cannot_compete")) throw new UserError("You are a judge at this event, so you cannot compete in it.");
    if (why.includes("team_members_one_team_per_event")) throw new UserError("You are already on a team at this event. Leave it first.");
    throw e;
  }
}
export async function createTeam(actor: Actor, eventId: string, name: string) {
  const me = mustBePerson(actor);
  return asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    if (!e.settings.teams || ["draft", "ended", "archived", "cancelled"].includes(e.status)) throw new UserError("This event is not taking teams.");
    await mustHavePlace(tx, eventId, me);
    const [clash] = await tx.select().from(teams).where(and(eq(teams.eventId, eventId), eq(teams.name, name)));
    if (clash) throw new UserError("Another team already has this name.", "name");
    const [n] = await tx.select({ n: sql<number>`coalesce(max(${teams.tableNumber}), 0)::int` }).from(teams).where(eq(teams.eventId, eventId));
    const [t] = await tx.insert(teams).values({ eventId, name, captainId: me, tableNumber: n!.n + 1 }).returning();
    await addMember(tx, eventId, t!.id, me);
    await tx.insert(teamInvites).values({ teamId: t!.id, code: readableCode() });
    await tx.insert(projects).values({ eventId, teamId: t!.id, slug: `${slugify(name)}-${newToken(4).toLowerCase().replace(/[^a-z0-9]/g, "x")}` });
    return t!;
  });
}
export async function joinTeam(actor: Actor, eventId: string, code: string) {
  const me = mustBePerson(actor);
  await asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    await mustHavePlace(tx, eventId, me);
    const [found] = await tx.select({ t: teams }).from(teamInvites).innerJoin(teams, eq(teams.id, teamInvites.teamId))
      .where(and(eq(teamInvites.code, code.trim().toUpperCase()), eq(teams.eventId, eventId), isNull(teamInvites.revokedAt)));
    if (!found) throw new UserError("That invite code does not match a team at this event.", "code");
    const [n] = await tx.select({ n: count() }).from(teamMembers).where(eq(teamMembers.teamId, found.t.id));
    if (n!.n >= e.settings.teamSize) throw new UserError(`That team is full. Teams have at most ${e.settings.teamSize} people.`, "code");
    await addMember(tx, eventId, found.t.id, me);
  });
}
export async function leaveTeam(actor: Actor, eventId: string) {
  const me = mustBePerson(actor);
  await asSystem(async (tx) => {
    const [m] = await tx.select({ m: teamMembers, t: teams, p: projects }).from(teamMembers).innerJoin(teams, eq(teams.id, teamMembers.teamId)).leftJoin(projects, eq(projects.teamId, teams.id))
      .where(and(eq(teamMembers.eventId, eventId), eq(teamMembers.profileId, me)));
    if (!m) throw new NotAllowed();
    if (m.p?.submittedAt) throw new UserError("Your team has submitted, so its members are fixed. Ask an organiser if this is wrong.");
    await tx.delete(teamMembers).where(eq(teamMembers.id, m.m.id));
    const rest = await tx.select().from(teamMembers).where(eq(teamMembers.teamId, m.t.id)).orderBy(teamMembers.createdAt);
    if (!rest.length) await tx.delete(teams).where(eq(teams.id, m.t.id));
    else if (m.t.captainId === me) await tx.update(teams).set({ captainId: rest[0]!.profileId }).where(eq(teams.id, m.t.id));
  });
}
export async function renewInvite(actor: Actor, teamId: string) {
  const me = mustBePerson(actor);
  await asSystem(async (tx) => {
    const [t] = await tx.select().from(teams).where(and(eq(teams.id, teamId), eq(teams.captainId, me)));
    if (!t) throw new NotAllowed();
    await tx.update(teamInvites).set({ revokedAt: new Date() }).where(eq(teamInvites.teamId, teamId));
    await tx.insert(teamInvites).values({ teamId, code: readableCode() });
  });
}

/* ---- Find a team ---- */
export async function savePost(actor: Actor, eventId: string, p: { offers: string; wants: string; idea: string }) {
  const me = mustBePerson(actor);
  await asSystem((tx) => mustHavePlace(tx, eventId, me));
  await asActor(actor, (tx) => tx.insert(teamPosts).values({ eventId, profileId: me, ...p }).onConflictDoUpdate({ target: [teamPosts.eventId, teamPosts.profileId], set: p }));
}
export const removePost = (actor: Actor, eventId: string) => asActor(actor, (tx) => tx.delete(teamPosts).where(and(eq(teamPosts.eventId, eventId), eq(teamPosts.profileId, mustBePerson(actor)))));
export const board = (eventId: string) => asSystem((tx) => tx.select({ profileId: teamPosts.profileId, name: profiles.name, offers: teamPosts.offers, wants: teamPosts.wants, idea: teamPosts.idea })
  .from(teamPosts).innerJoin(profiles, eq(profiles.id, teamPosts.profileId)).where(eq(teamPosts.eventId, eventId)).orderBy(teamPosts.createdAt));
/** The site carries the message. Neither side sees the other's address. */
export async function messagePerson(actor: Actor, eventId: string, to: string, message: string) {
  const me = mustBePerson(actor);
  await asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    await mustHavePlace(tx, eventId, me); await mustHavePlace(tx, eventId, to);
    await mailPerson(tx, e, to, "team_message", { to: `/events/${e.slug}/team?reply=${me}#message`, vars: { sender: actor.name || "A builder", message } });
  });
}

/* ---- Submissions ---- */
export const deadlineFor = (e: Pick<EventRow, "submissionsCloseAt" | "endsAt">, extendedUntil: Date | null) =>
  new Date(Math.max((e.submissionsCloseAt ?? e.endsAt).getTime(), extendedUntil?.getTime() ?? 0));

export interface ProjectInput {
  title: string; summary: string; description: string; trackId: string | null; challengeId: string | null; demoUrl: string; repoUrl: string; videoUrl: string;
  existedBefore: string; aiUse: string; wantsStage: boolean;
}
/** Saves a draft or submits. The deadline is compared with the database clock, never the device's. */
export async function saveProject(actor: Actor, projectId: string, input: Partial<ProjectInput>, submit: boolean): Promise<{ submitted: boolean; savedAt: Date }> {
  const me = mustBePerson(actor);
  return asSystem(async (tx) => {
    const [row] = await tx.select({ p: projects, e: events, now: sql<string>`now()` }).from(projects).innerJoin(events, eq(events.id, projects.eventId))
      .innerJoin(teamMembers, and(eq(teamMembers.teamId, projects.teamId), eq(teamMembers.profileId, me))).where(eq(projects.id, projectId)).for("update", { of: projects });
    if (!row) throw new NotAllowed();
    const now = new Date(row.now), deadline = deadlineFor(row.e, row.p.extendedUntil);
    if (now > deadline) throw new UserError(`Submissions closed at ${stamp(deadline)}. Speak to an organiser if you need help.`);
    if (!["open", "closed", "live"].includes(row.e.status)) throw new UserError("Submissions are not open for this event.");
    if (input.trackId && !(await tx.select().from(tracks).where(and(eq(tracks.id, input.trackId), eq(tracks.eventId, row.e.id)))).length) throw new UserError("Choose a track from the list.", "trackId");
    if (input.challengeId && !(await tx.select().from(challenges).where(and(eq(challenges.id, input.challengeId), eq(challenges.eventId, row.e.id)))).length) throw new UserError("Choose a challenge from the list.", "challengeId");
    const next = { ...row.p, ...input };
    if (submit) {
      if (!next.title) throw new UserError("Give your project a title.", "title");
      if (!next.summary) throw new UserError("Write a one-line summary.", "summary");
      if (!next.demoUrl && !next.repoUrl && !next.videoUrl) throw new UserError("Add at least one link: a demo, a repo or a video.", "demoUrl");
      if (!next.existedBefore) throw new UserError("Say what existed before the event. Write 'Nothing' if you started from zero.", "existedBefore");
    }
    const first = submit && !row.p.submittedAt;
    await tx.update(projects).set({ ...input, ...(first ? { submittedAt: now } : {}), updatedAt: now }).where(eq(projects.id, projectId));
    if (first) for (const m of await tx.select().from(teamMembers).where(eq(teamMembers.teamId, row.p.teamId))) {
      await mailPerson(tx, row.e, m.profileId, "submission_received", { to: `/events/${row.e.slug}/team`, vars: { project: next.title, deadline: stamp(deadline) } });
    }
    return { submitted: !!row.p.submittedAt || first, savedAt: now };
  });
}
export async function extendDeadline(actor: Actor, eventId: string, until: Date, projectId: string | null, reason: string) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    if (projectId) await tx.update(projects).set({ extendedUntil: until }).where(and(eq(projects.id, projectId), eq(projects.eventId, eventId)));
    else await tx.update(events).set({ submissionsCloseAt: until }).where(eq(events.id, eventId));
    await audit(tx, actor, "deadline.extended", { eventId, subject: projectId ?? "all teams", detail: { until: until.toISOString(), reason } });
  });
}
export const MAX_SHOTS = 5;
export async function addScreenshot(actor: Actor, projectId: string, file: { path: string; width: number; height: number; alt: string }) {
  mustBePerson(actor);
  await saveProject(actor, projectId, {}, false);
  await asActor(actor, async (tx) => {
    const [n] = await tx.select({ n: count() }).from(projectMedia).where(eq(projectMedia.projectId, projectId));
    if (n!.n >= MAX_SHOTS) throw new UserError(`You can add up to ${MAX_SHOTS} screenshots.`);
    await tx.insert(projectMedia).values({ projectId, ...file });
  });
}
export async function removeScreenshot(actor: Actor, mediaId: string) {
  return asActor(actor, async (tx) => (await tx.delete(projectMedia).where(eq(projectMedia.id, mediaId)).returning())[0]?.path ?? null);
}
/** Applicants who named teammates still need a real team; this shows organisers who is solo and who is not. */
export const teammatesNamed = (eventId: string) => asSystem((tx) => tx.select({ profileId: applications.profileId, teammates: applications.teammates }).from(applications).where(eq(applications.eventId, eventId)));
