import { sql } from "drizzle-orm";
import { asSystem } from "../db/client";
import { env } from "../lib/env";
import { hmac } from "../lib/tokens";

/** Counts attempts in a fixed window. Upstash when its keys are set, otherwise a Postgres table. Keys are hashed, so no address is stored. */
export async function underLimit(bucket: string, who: string, max: number, windowSeconds: number): Promise<boolean> {
  const key = `${bucket}:${hmac(who).slice(0, 32)}`;
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const res = await fetch(`${env.UPSTASH_REDIS_REST_URL}/pipeline`, {
        method: "POST", signal: AbortSignal.timeout(2000), headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` },
        body: JSON.stringify([["INCR", key], ["EXPIRE", key, String(windowSeconds), "NX"]]),
      });
      const [first] = (await res.json()) as { result: number }[];
      if (first) return first.result <= max;
    } catch { /* fall through to Postgres */ }
  }
  const [row] = await asSystem((tx) => tx.execute<{ count: number }>(sql`
    insert into rate_limits (key, count, reset_at) values (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    on conflict (key) do update set count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
    returning count`));
  return Number(row!.count) <= max;
}
