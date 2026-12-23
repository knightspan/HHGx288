import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { asActor, asSystem } from "../../db/client";
import { awards, eventRoles, events, judgeAssignments, judgeConflicts, projects, rubricCriteria, scores, teamMembers, teams } from "../../db/schema";
import { type Actor, hasRole, mustBePerson, mustBeStaff } from "../actor";
import { assignJudges, rankProjects } from "../domain/judging";
import { NotAllowed, UserError } from "../errors";
import { audit } from "./audit";
import { lockEvent, mailPerson } from "./registrations";

export async function autoAssign(actor: Actor, eventId: string) {
  mustBeStaff(actor, eventId);
  return asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    const ps = await tx.select({ id: projects.id }).from(projects).where(and(eq(projects.eventId, eventId), isNotNull(projects.submittedAt))).orderBy(asc(projects.submittedAt));
    const js = await tx.select({ id: eventRoles.profileId }).from(eventRoles).where(and(eq(eventRoles.eventId, eventId), eq(eventRoles.role, "judge"))).orderBy(eventRoles.createdAt);
    if (!ps.length) throw new UserError("There are no submitted projects yet.");
    if (js.length < e.settings.judgesPerProject) throw new UserError(`Each project needs ${e.settings.judgesPerProject} judges, and this event has ${js.length}.`);
    const conflicts = await tx.select().from(judgeConflicts).where(inArray(judgeConflicts.projectId, ps.map((p) => p.id)));
    const existing = await tx.select().from(judgeAssignments).where(eq(judgeAssignments.eventId, eventId));
    const plan = assignJudges(ps.map((p) => p.id), js.map((j) => j.id), e.settings.judgesPerProject, conflicts, existing);
    if (plan.added.length) await tx.insert(judgeAssignments).values(plan.added.map((a) => ({ eventId, ...a }))).onConflictDoNothing();
    await audit(tx, actor, "judging.assigned", { eventId, detail: { added: plan.added.length, short: plan.short.length } });
    return { added: plan.added.length, short: plan.short.length };
  });
}

/** Everything a judge sees: their projects, table by table, without conflicts. */
export async function judgeSheet(actor: Actor, eventId: string) {
  if (!hasRole(actor, eventId, "judge")) throw new NotAllowed();
  const me = mustBePerson(actor), tables = await asSystem((s) => s.select({ id: teams.id, name: teams.name, table: teams.tableNumber }).from(teams).where(eq(teams.eventId, eventId)));
  return asActor(actor, async (tx) => {
  const list = await tx.select({ a: judgeAssignments, p: projects }).from(judgeAssignments).innerJoin(projects, eq(projects.id, judgeAssignments.projectId))
    .where(and(eq(judgeAssignments.eventId, eventId), eq(judgeAssignments.judgeId, me)));
  const mine = await tx.select().from(scores).where(eq(scores.judgeId, me));
  const criteria = await tx.select().from(rubricCriteria).where(eq(rubricCriteria.eventId, eventId)).orderBy(rubricCriteria.sort);
  const byTeam = new Map(tables.map((t) => [t.id, t]));
  return { criteria, projects: list.map(({ a, p }) => ({ ...p, team: byTeam.get(p.teamId)?.name ?? "", table: byTeam.get(p.teamId)?.table ?? null, note: a.note, scoredAt: a.submittedAt, scores: Object.fromEntries(mine.filter((s) => s.projectId === p.id).map((s) => [s.criterionId, s.value])) })).sort((a, b) => (a.table ?? 999) - (b.table ?? 999)) };
  });
}

export async function saveScores(actor: Actor, eventId: string, projectId: string, values: Record<string, number>, note: string) {
  const me = mustBePerson(actor);
  await asActor(actor, async (tx) => {
    const [a] = await tx.select().from(judgeAssignments).where(and(eq(judgeAssignments.judgeId, me), eq(judgeAssignments.projectId, projectId), eq(judgeAssignments.eventId, eventId)));
    if (!a) throw new NotAllowed();
    const [e] = await tx.select().from(events).where(eq(events.id, eventId));
    if (e?.resultsPublishedAt) throw new UserError("Results are published, so scores are locked.");
    const criteria = await tx.select().from(rubricCriteria).where(eq(rubricCriteria.eventId, eventId));
    for (const c of criteria) {
      const value = values[c.id];
      if (!value || value < 1 || value > 5) throw new UserError(`Score "${c.name}" from 1 to 5.`, c.id);
      await tx.insert(scores).values({ judgeId: me, projectId, criterionId: c.id, value }).onConflictDoUpdate({ target: [scores.judgeId, scores.projectId, scores.criterionId], set: { value, updatedAt: new Date() } });
    }
    await tx.update(judgeAssignments).set({ submittedAt: new Date(), note }).where(eq(judgeAssignments.id, a.id));
  });
}

/** A conflict removes the project from the judge at once, and hands it to the least busy judge who is free of conflicts. */
export async function declareConflict(actor: Actor, eventId: string, projectId: string) {
  const me = mustBePerson(actor);
  if (!hasRole(actor, eventId, "judge")) throw new NotAllowed();
  await asSystem(async (tx) => {
    const [p] = await tx.select().from(projects).where(and(eq(projects.id, projectId), eq(projects.eventId, eventId)));
    if (!p) throw new NotAllowed();
    await tx.insert(judgeConflicts).values({ judgeId: me, projectId }).onConflictDoNothing();
    await tx.delete(scores).where(and(eq(scores.judgeId, me), eq(scores.projectId, projectId)));
    const removed = await tx.delete(judgeAssignments).where(and(eq(judgeAssignments.judgeId, me), eq(judgeAssignments.projectId, projectId))).returning();
    if (removed.length) {
      const e = await lockEvent(tx, eventId);
      const js = await tx.select({ id: eventRoles.profileId }).from(eventRoles).where(and(eq(eventRoles.eventId, eventId), eq(eventRoles.role, "judge"))).orderBy(eventRoles.createdAt);
      const plan = assignJudges([projectId], js.map((j) => j.id), e.settings.judgesPerProject, await tx.select().from(judgeConflicts).where(eq(judgeConflicts.projectId, projectId)), await tx.select().from(judgeAssignments).where(eq(judgeAssignments.eventId, eventId)));
      if (plan.added.length) await tx.insert(judgeAssignments).values(plan.added.map((a) => ({ eventId, ...a })));
    }
    await audit(tx, actor, "judging.conflict", { eventId, subject: projectId });
  });
}

export async function standings(actor: Actor, eventId: string) {
  mustBeStaff(actor, eventId);
  return asSystem(async (tx) => {
    const criteria = await tx.select().from(rubricCriteria).where(eq(rubricCriteria.eventId, eventId)).orderBy(rubricCriteria.sort);
    const ps = await tx.select({ p: projects, team: teams.name, table: teams.tableNumber }).from(projects).innerJoin(teams, eq(teams.id, projects.teamId)).where(and(eq(projects.eventId, eventId), isNotNull(projects.submittedAt)));
    const rows = ps.length ? await tx.select().from(scores).where(inArray(scores.projectId, ps.map((x) => x.p.id))) : [];
    const assigned = await tx.select().from(judgeAssignments).where(eq(judgeAssignments.eventId, eventId));
    const ranked = rankProjects(rows, criteria);
    return {
      criteria, assigned: assigned.length, done: assigned.filter((a) => a.submittedAt).length,
      projects: ps.map((x) => ({ ...x.p, team: x.team, table: x.table, judges: assigned.filter((a) => a.projectId === x.p.id).length, rank: ranked.find((r) => r.projectId === x.p.id) ?? null }))
        .sort((a, b) => (a.rank?.adjustedRank ?? 999) - (b.rank?.adjustedRank ?? 999) || (a.rank?.rawRank ?? 999) - (b.rank?.rawRank ?? 999) || (a.table ?? 999) - (b.table ?? 999)), // Ties go by table number, so the list never reshuffles.
    };
  });
}

/** A person confirms the finalists and their order. Rankings only advise. */
export async function setFinalists(actor: Actor, eventId: string, orderedIds: string[]) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    if (orderedIds.length > e.settings.finalists) throw new UserError(`This event has ${e.settings.finalists} demo slots.`);
    await tx.update(projects).set({ isFinalist: false, demoOrder: null }).where(eq(projects.eventId, eventId));
    for (const [i, id] of orderedIds.entries()) await tx.update(projects).set({ isFinalist: true, demoOrder: i + 1 }).where(and(eq(projects.id, id), eq(projects.eventId, eventId), isNotNull(projects.submittedAt)));
    await audit(tx, actor, "finalists.confirmed", { eventId, detail: { projects: orderedIds } });
  });
}
export async function saveAward(actor: Actor, eventId: string, a: { projectId: string; title: string; citation: string }) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    const [p] = await tx.select().from(projects).where(and(eq(projects.id, a.projectId), eq(projects.eventId, eventId)));
    if (!p) throw new NotAllowed();
    await tx.insert(awards).values({ eventId, ...a });
    await audit(tx, actor, "award.drafted", { eventId, subject: a.projectId, detail: { title: a.title } });
  });
}
/** Publishes every award in one action and tells every team. */
export async function publishResults(actor: Actor, eventId: string) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    const e = await lockEvent(tx, eventId);
    if (e.resultsPublishedAt) throw new UserError("Results are already published.");
    if (e.status !== "ended") throw new UserError("Move the event to Ended first. Projects become public at that point.");
    const list = await tx.select().from(awards).where(eq(awards.eventId, eventId));
    if (!list.length) throw new UserError("Add at least one award before publishing.");
    await tx.update(events).set({ resultsPublishedAt: sql`now()` }).where(eq(events.id, eventId));
    for (const m of await tx.select().from(teamMembers).where(eq(teamMembers.eventId, eventId))) await mailPerson(tx, e, m.profileId, "results", { to: `/events/${e.slug}/projects`, dedupeKey: `results:${eventId}:${m.profileId}` });
    await audit(tx, actor, "results.published", { eventId, detail: { awards: list.length } });
  });
}
