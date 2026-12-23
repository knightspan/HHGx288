/* Scoring maths. Judges score each criterion 1 to 5. A judge's total for a project is the weighted mean, on 0-100.
   To correct for harsh and generous judges each judge's totals are turned into z-scores (mean 0, spread 1),
   the first correction described in Anish Athalye's "Designing a Better Judging System". It is shown beside the raw rank,
   never instead of it, because it is unreliable when a judge has seen only a few projects. */

export interface Criterion { id: string; weight: number }
export interface ScoreRow { judgeId: string; projectId: string; criterionId: string; value: number }
export interface Ranked {
  projectId: string; judges: number; raw: number; adjusted: number; rawRank: number; adjustedRank: number; spread: number;
}
/** Below this many projects a judge's own average says too little to correct with. */
export const MIN_FOR_NORMALISING = 3;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const deviation = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
};

/** One total per judge and project, 0-100. Incomplete score sheets are left out. */
export function judgeTotals(scores: ScoreRow[], criteria: Criterion[]) {
  const weights = new Map(criteria.map((c) => [c.id, c.weight]));
  const sum = criteria.reduce((a, c) => a + c.weight, 0);
  const sheets = new Map<string, { judgeId: string; projectId: string; got: Map<string, number> }>();
  for (const s of scores) {
    if (!weights.has(s.criterionId)) continue;
    const key = `${s.judgeId}|${s.projectId}`;
    const sheet = sheets.get(key) ?? { judgeId: s.judgeId, projectId: s.projectId, got: new Map() };
    sheet.got.set(s.criterionId, s.value);
    sheets.set(key, sheet);
  }
  return [...sheets.values()].filter((s) => s.got.size === criteria.length).map((s) => ({
    judgeId: s.judgeId, projectId: s.projectId,
    total: [...s.got].reduce((a, [c, v]) => a + ((v - 1) / 4) * 100 * (weights.get(c) ?? 0), 0) / sum,
  }));
}

export function rankProjects(scores: ScoreRow[], criteria: Criterion[]): Ranked[] {
  const totals = judgeTotals(scores, criteria);
  if (!totals.length) return [];
  const all = totals.map((t) => t.total);
  const overallMean = mean(all), overallSpread = deviation(all) || 1;
  const byJudge = Map.groupBy(totals, (t) => t.judgeId);
  const stats = new Map([...byJudge].map(([j, ts]) => {
    const xs = ts.map((t) => t.total), sd = deviation(xs);
    return [j, xs.length >= MIN_FOR_NORMALISING && sd > 0 ? { m: mean(xs), sd } : { m: overallMean, sd: overallSpread }] as const;
  }));
  const rows = [...Map.groupBy(totals, (t) => t.projectId)].map(([projectId, ts]) => {
    const raw = mean(ts.map((t) => t.total));
    const z = mean(ts.map((t) => { const s = stats.get(t.judgeId)!; return (t.total - s.m) / s.sd; }));
    return { projectId, judges: ts.length, raw, adjusted: overallMean + z * overallSpread, spread: deviation(ts.map((t) => t.total)) };
  });
  const rankBy = (key: "raw" | "adjusted") => {
    const sorted = [...rows].sort((a, b) => b[key] - a[key]);
    return new Map(sorted.map((r) => [r.projectId, 1 + sorted.findIndex((s) => Math.abs(s[key] - r[key]) < 1e-9)]));
  };
  const rawRanks = rankBy("raw"), adjustedRanks = rankBy("adjusted");
  return rows.map((r) => ({ ...r, rawRank: rawRanks.get(r.projectId)!, adjustedRank: adjustedRanks.get(r.projectId)! }))
    .sort((a, b) => a.adjustedRank - b.adjustedRank || a.rawRank - b.rawRank);
}

/** Gives every project `perProject` judges, keeps the load even, and never pairs a judge with a conflict. */
export function assignJudges(projectIds: string[], judgeIds: string[], perProject: number,
  conflicts: ReadonlyArray<{ judgeId: string; projectId: string }>, existing: ReadonlyArray<{ judgeId: string; projectId: string }> = []) {
  const blocked = new Set(conflicts.map((c) => `${c.judgeId}|${c.projectId}`));
  const have = new Set(existing.map((e) => `${e.judgeId}|${e.projectId}`));
  const load = new Map(judgeIds.map((j) => [j, 0]));
  for (const e of existing) load.set(e.judgeId, (load.get(e.judgeId) ?? 0) + 1);
  const allowed = (p: string) => judgeIds.filter((j) => !blocked.has(`${j}|${p}`));
  const added: { judgeId: string; projectId: string }[] = [];
  const short: string[] = [];
  /* Hardest to staff first, so conflicts do not strand the last project. */
  for (const p of [...projectIds].sort((a, b) => allowed(a).length - allowed(b).length)) {
    let count = judgeIds.filter((j) => have.has(`${j}|${p}`) && !blocked.has(`${j}|${p}`)).length;
    for (const j of allowed(p).filter((x) => !have.has(`${x}|${p}`)).sort((a, b) => load.get(a)! - load.get(b)! || judgeIds.indexOf(a) - judgeIds.indexOf(b))) {
      if (count >= perProject) break;
      added.push({ judgeId: j, projectId: p }); have.add(`${j}|${p}`); load.set(j, load.get(j)! + 1); count++;
    }
    if (count < perProject) short.push(p);
  }
  return { added, short };
}

/** Judges needed: MLH's formula, ceil(projects x visits x minutes per visit / minutes available). */
export const judgesNeeded = (projects: number, visits: number, minutesPerVisit: number, minutesAvailable: number) =>
  Math.max(visits, Math.ceil((projects * visits * minutesPerVisit) / Math.max(1, minutesAvailable)));
