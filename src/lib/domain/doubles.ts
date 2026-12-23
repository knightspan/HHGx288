/* Random pairs and a simple knockout bracket for doubles hour. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
/** An odd person out joins the last pair, and the three rotate. */
export function drawPairs<T>(people: readonly T[], random?: () => number): T[][] {
  const s = shuffle(people, random), pairs: T[][] = [];
  for (let i = 0; i + 1 < s.length; i += 2) pairs.push([s[i]!, s[i + 1]!]);
  if (s.length % 2 && s.length > 1) pairs.at(-1)!.push(s.at(-1)!);
  return pairs;
}
export interface PairState { pair: number; out: number | null }
export interface Match { a: number; b: number | null }
/** Builds every round so far. Pairs still in play meet in order; an odd pair gets a bye. */
export function bracket(pairs: PairState[]): Match[][] {
  const rounds: Match[][] = [];
  let alive = pairs.map((p) => p.pair).sort((x, y) => x - y);
  for (let round = 1; alive.length > 1 && round <= 10; round++) {
    const matches: Match[] = [];
    for (let i = 0; i < alive.length; i += 2) matches.push({ a: alive[i]!, b: alive[i + 1] ?? null });
    rounds.push(matches);
    const lost = new Set(pairs.filter((p) => p.out === round).map((p) => p.pair));
    if (matches.some((m) => m.b !== null && !lost.has(m.a) && !lost.has(m.b))) break;
    alive = alive.filter((p) => !lost.has(p));
  }
  return rounds;
}
export const champion = (pairs: PairState[]) => {
  const alive = pairs.filter((p) => p.out === null);
  return pairs.length > 1 && alive.length === 1 ? alive[0]!.pair : null;
};
