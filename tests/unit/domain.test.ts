import { describe, expect, it } from "vitest";
import { APPLICATION_STATUSES } from "@/db/schema";
import { canMove, TRANSITIONS } from "@/lib/domain/application-state";
import { bracket, champion, drawPairs } from "@/lib/domain/doubles";
import { entryOpen, mainAction } from "@/lib/domain/event-state";
import { assignJudges, judgesNeeded, rankProjects } from "@/lib/domain/judging";
import { clock, dateRange, fromLocalInput, toLocalInput } from "@/lib/time";

describe("application states", () => {
  const allowed = new Set([
    "draft>submitted", "submitted>in_review", "submitted>withdrawn", "in_review>accepted", "in_review>waitlisted", "in_review>declined", "in_review>withdrawn",
    "waitlisted>accepted", "waitlisted>declined", "waitlisted>withdrawn", "accepted>confirmed", "accepted>expired", "accepted>withdrawn",
    "confirmed>checked_in", "confirmed>no_show", "confirmed>cancelled", "no_show>checked_in",
  ]);
  const every = APPLICATION_STATUSES.flatMap((a) => APPLICATION_STATUSES.map((b) => [a, b] as const));
  it.each(every)("%s to %s", (a, b) => expect(canMove(a, b)).toBe(allowed.has(`${a}>${b}`)));
  it("covers every status", () => expect(Object.keys(TRANSITIONS).sort()).toEqual([...APPLICATION_STATUSES].sort()));
});

describe("judging", () => {
  const criteria = [{ id: "c", weight: 100 }];
  const row = (judgeId: string, projectId: string, value: number) => ({ judgeId, projectId, criterionId: "c", value });
  /* The harsh judge puts B first among the three they saw. The generous judge ranks B last of theirs.
     Raw averages favour whoever met the generous judge; the adjusted order corrects for it. */
  const fixed = [
    row("harsh", "A", 1), row("harsh", "B", 3), row("harsh", "C", 2),
    row("kind", "D", 5), row("kind", "E", 4), row("kind", "F", 3),
  ];
  it("moves the harsh judge's favourite level with the generous judge's", () => {
    const r = Object.fromEntries(rankProjects(fixed, criteria).map((x) => [x.projectId, x]));
    expect([r.D!.rawRank, r.E!.rawRank, r.B!.rawRank]).toEqual([1, 2, 3]);
    expect([r.D!.adjustedRank, r.B!.adjustedRank]).toEqual([1, 1]);
    expect([r.C!.adjustedRank, r.E!.adjustedRank]).toEqual([3, 3]);
    expect([r.A!.adjustedRank, r.F!.adjustedRank]).toEqual([5, 5]);
  });
  it("weighs criteria", () => {
    const two = [{ id: "x", weight: 75 }, { id: "y", weight: 25 }];
    const [first] = rankProjects([{ judgeId: "j", projectId: "P", criterionId: "x", value: 5 }, { judgeId: "j", projectId: "P", criterionId: "y", value: 1 }], two);
    expect(first!.raw).toBe(75);
  });
  it("ignores half-finished sheets", () => expect(rankProjects([row("j", "A", 3)], [...criteria, { id: "d", weight: 10 }])).toEqual([]));
  it("gives each project three judges, balanced, without conflicts", () => {
    const projects = Array.from({ length: 12 }, (_, i) => `p${i}`), judges = ["a", "b", "c", "d", "e", "f"];
    const conflicts = [{ judgeId: "a", projectId: "p0" }, { judgeId: "b", projectId: "p0" }];
    const { added, short } = assignJudges(projects, judges, 3, conflicts);
    expect(short).toEqual([]);
    for (const p of projects) expect(new Set(added.filter((x) => x.projectId === p).map((x) => x.judgeId)).size).toBe(3);
    expect(added.some((x) => x.projectId === "p0" && ["a", "b"].includes(x.judgeId))).toBe(false);
    const loads = judges.map((j) => added.filter((x) => x.judgeId === j).length);
    expect(Math.max(...loads) - Math.min(...loads)).toBeLessThanOrEqual(1);
  });
  it("reports projects it cannot staff", () => expect(assignJudges(["p"], ["a", "b"], 3, []).short).toEqual(["p"]));
  it("counts judges with the MLH formula", () => expect(judgesNeeded(20, 3, 4, 60)).toBe(4));
});

describe("events", () => {
  const e = { type: "meetup" as const, status: "open" as const, slug: "x", applyOpensAt: null, applyClosesAt: null, startsAt: new Date("2027-01-30T10:30Z"), endsAt: new Date("2027-01-30T13:30Z"), settings: { entry: "rsvp" as const } };
  it("follows status and dates", () => {
    expect(mainAction(e).label).toBe("Save my place");
    expect(mainAction({ ...e, status: "closed" }).href).toBeNull();
    expect(mainAction({ ...e, status: "live" }).href).toBe("/events/x/live");
    expect(entryOpen({ ...e, applyClosesAt: new Date("2027-01-01") }, new Date("2027-01-02"))).toBe(false);
    expect(entryOpen({ ...e, applyOpensAt: new Date("2027-01-05") }, new Date("2027-01-02"))).toBe(false);
  });
  it("shows Indian time", () => {
    expect(clock(e.startsAt)).toBe("4 pm");
    expect(dateRange(e.startsAt, e.endsAt)).toBe("Saturday 30 January 2027, 4 pm to 7 pm");
    expect(toLocalInput(fromLocalInput("2027-03-12T18:00"))).toBe("2027-03-12T18:00");
  });
});

describe("doubles", () => {
  it("pairs everyone once", () => {
    const pairs = drawPairs([1, 2, 3, 4, 5, 6, 7], () => 0.4);
    expect(pairs.flat().sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(pairs.map((p) => p.length)).toEqual([2, 2, 3]);
  });
  it("plays down to one pair", () => {
    expect(bracket([1, 2, 3].map((pair) => ({ pair, out: null })))).toEqual([[{ a: 1, b: 2 }, { a: 3, b: null }]]);
    const done = [{ pair: 1, out: null }, { pair: 2, out: 1 }, { pair: 3, out: 2 }];
    expect(bracket(done)).toHaveLength(2);
    expect(champion(done)).toBe(1);
  });
});
