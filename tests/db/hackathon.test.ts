import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { asActor, asSystem } from "@/db/client";
import * as s from "@/db/schema";
import { autoAssign, declareConflict, judgeSheet, publishResults, saveAward, saveScores, setFinalists, standings } from "@/lib/services/judging";
import { setEventStatus } from "@/lib/services/events-admin";
import { createTeam, extendDeadline, joinTeam, saveProject } from "@/lib/services/teams";
import type { Actor } from "@/lib/actor";
import { makeEvent, person, rsvpAs } from "./helpers";

const soon = (h: number) => new Date(Date.now() + h * 3_600_000);
const projectOf = async (teamId: string) => (await asSystem((tx) => tx.select().from(s.projects).where(eq(s.projects.teamId, teamId))))[0]!;
const good = { title: "Rally", summary: "Tracks a ball", repoUrl: "https://example.com/r", existedBefore: "Nothing" };
async function builder(eventId: string, name: string) { const p = await person(name); await rsvpAs(p, eventId); return p; }

describe("teams", () => {
  it("keeps to the size limit and one team per person, even when two join at once", async () => {
    const e = await makeEvent("hackathon", { capacity: 10 }); const cap = await builder(e.id, "Cap"); const t = await createTeam(cap, e.id, "Kitchen");
    const [inv] = await asSystem((tx) => tx.select().from(s.teamInvites).where(eq(s.teamInvites.teamId, t.id)));
    const others = await Promise.all(["a", "b", "c", "d"].map((n) => builder(e.id, n)));
    const joins = await Promise.allSettled(others.map((o) => joinTeam(o, e.id, inv!.code.toLowerCase())));
    expect(joins.filter((j) => j.status === "fulfilled")).toHaveLength(2);
    await expect(createTeam(cap, e.id, "Second")).rejects.toThrow("already on a team");
  });
  it("does not let a judge compete, whichever comes first", async () => {
    const e = await makeEvent("hackathon", { capacity: 10 }); const j = await person("J", { roles: [[e.id, "judge"]] }); await rsvpAs(j, e.id);
    await expect(createTeam(j, e.id, "Sneaky")).rejects.toThrow("judge");
    const c = await builder(e.id, "C"); await createTeam(c, e.id, "Fair");
    await expect(asSystem((tx) => tx.insert(s.eventRoles).values({ eventId: e.id, profileId: c.profileId!, role: "judge" }))).rejects.toThrow();
  });
});

describe("submissions", () => {
  it("refuses a late submission by server time, and honours a logged extension", async () => {
    const e = await makeEvent("hackathon", { capacity: 5, startsAt: soon(-10), endsAt: soon(5), submissionsCloseAt: soon(1), status: "open" });
    const c = await builder(e.id, "C"); const p = await projectOf((await createTeam(c, e.id, "T")).id);
    await saveProject(c, p.id, { title: "Draft" }, false);
    await asSystem((tx) => tx.update(s.events).set({ submissionsCloseAt: soon(-1) }).where(eq(s.events.id, e.id)));
    /* A device clock set to yesterday changes nothing: no time is read from the request. */
    await expect(saveProject(c, p.id, good, true)).rejects.toThrow("Submissions closed");
    const org = await person("Org", { roles: [[e.id, "organiser"]] });
    await extendDeadline(org, e.id, soon(0.5), p.id, "Power cut at table 4");
    expect((await saveProject(c, p.id, good, true)).submitted).toBe(true);
    expect(await asSystem((tx) => tx.select().from(s.auditLog).where(sql`${s.auditLog.action} = 'deadline.extended' and ${s.auditLog.eventId} = ${e.id}`))).toHaveLength(1);
  });
  it("cannot be edited by another team", async () => {
    const e = await makeEvent("hackathon", { capacity: 5 }); const [a, b] = [await builder(e.id, "A"), await builder(e.id, "B")];
    const p = await projectOf((await createTeam(a!, e.id, "A")).id); await createTeam(b!, e.id, "B");
    await expect(saveProject(b!, p.id, { title: "stolen" }, false)).rejects.toThrow();
    expect(await asActor(b!, (tx) => tx.select().from(s.projects).where(eq(s.projects.id, p.id)))).toEqual([]);
  });
});

it("a full mock hackathon with 12 teams produces checked rankings", async () => {
  const e = await makeEvent("hackathon", { capacity: 50 }); const org = await person("Org", { roles: [[e.id, "organiser"]] });
  const judges: Actor[] = []; for (let i = 0; i < 5; i++) judges.push(await person(`Judge ${i}`, { roles: [[e.id, "judge"]] }));
  const quality = new Map<string, number>();
  for (let i = 0; i < 12; i++) {
    const c = await builder(e.id, `Cap ${i}`); const p = await projectOf((await createTeam(c, e.id, `Team ${i}`)).id);
    await saveProject(c, p.id, { ...good, title: `Project ${i}` }, true); quality.set(p.id, i);
  }
  expect((await autoAssign(org, e.id)).short).toBe(0);
  const firstSheet = await judgeSheet(judges[0]!, e.id); const refused = firstSheet.projects[0]!.id;
  await declareConflict(judges[0]!, e.id, refused);
  expect((await judgeSheet(judges[0]!, e.id)).projects.some((p) => p.id === refused)).toBe(false);
  await expect(saveScores(judges[0]!, e.id, refused, {}, "")).rejects.toThrow();
  for (const [ji, j] of judges.entries()) {
    const sheet = await judgeSheet(j, e.id);
    for (const p of sheet.projects) {
      /* A better project scores higher on at least one line, so no two of them are level. Judge 0 is a mark harsher. */
      const points = Math.round((quality.get(p.id)! / 11) * sheet.criteria.length * 4), n = sheet.criteria.length;
      const mark = (k: number) => 1 + Math.floor((points + n - 1 - k) / n) - (ji === 0 ? 1 : 0);
      await saveScores(j, e.id, p.id, Object.fromEntries(sheet.criteria.map((c, k) => [c.id, Math.min(5, Math.max(1, mark(k)))])), "");
    }
  }
  const st = await standings(org, e.id);
  expect(st.done).toBe(st.assigned);
  for (const p of st.projects) { expect(p.judges).toBeGreaterThanOrEqual(3); expect(p.rank!.judges).toBeGreaterThanOrEqual(3); }
  expect((await standings(org, e.id)).projects.map((p) => p.id)).toEqual(st.projects.map((p) => p.id));
  const top = st.projects.slice(0, 3).map((p) => quality.get(p.id)!); expect(Math.min(...top)).toBeGreaterThanOrEqual(8);
  expect(quality.get(st.projects.at(-1)!.id)!).toBeLessThanOrEqual(2);
  expect(st.projects.some((p) => p.isFinalist)).toBe(false);
  await setFinalists(org, e.id, st.projects.slice(0, 8).map((p) => p.id));
  await expect(setFinalists(org, e.id, st.projects.slice(0, 9).map((p) => p.id))).rejects.toThrow("8 demo slots");
  await saveAward(org, e.id, { projectId: st.projects[0]!.id, title: "First", citation: "Works live." });
  const visitor = () => asActor({ profileId: null, mode: "visitor" }, (tx) => tx.select().from(s.awards).where(eq(s.awards.eventId, e.id)));
  expect(await visitor()).toEqual([]);
  await expect(publishResults(org, e.id)).rejects.toThrow("Ended");
  await setEventStatus(org, e.id, "live"); await setEventStatus(org, e.id, "ended"); await publishResults(org, e.id);
  expect(await visitor()).toHaveLength(1);
});
