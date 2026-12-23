import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { env } from "../lib/env";
import * as schema from "./schema";
import { databaseTls } from "./tls";

type Db = PostgresJsDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const globalDb = globalThis as unknown as { __hhgSql?: ReturnType<typeof postgres> };
/* prepare: false because Supabase's transaction pooler (port 6543) does not support prepared statements. */
const client = (globalDb.__hhgSql ??= postgres(env.DATABASE_URL, { ...databaseTls(env.DATABASE_URL), prepare: false, max: 10, idle_timeout: 20, onnotice: () => {} }));

export const db: Db = drizzle(client, { schema });
export const closeDb = () => client.end({ timeout: 2 });

/* A call inside another call holds one connection while it waits for a second. On a busy day enough of those wait for each other
   forever. Pass "tx" down instead. Outside production this is an error, so tests find it. */
const inside = new AsyncLocalStorage<true>();
function start<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  if (inside.getStore() && env.APP_ENV !== "production") throw new Error("A database call was started inside another one. Pass the open transaction instead.");
  return inside.run(true, () => db.transaction(work));
}

export interface DbActor { profileId: string | null; mode: "visitor" | "guest" | "member" | "crew"; crewEventId?: string | null }

/** Runs queries as a person. Row-level security applies to everything inside. */
export function asActor<T>(actor: DbActor, work: (tx: Tx) => Promise<T>): Promise<T> {
  return start(async (tx) => {
    await tx.execute(sql`select set_config('app.profile_id', ${actor.profileId ?? ""}, true),
      set_config('app.mode', ${actor.mode}, true), set_config('app.crew_event', ${actor.crewEventId ?? ""}, true)`);
    await tx.execute(sql`set local role app_user`);
    return work(tx);
  });
}
export const asVisitor = <T>(work: (tx: Tx) => Promise<T>) => asActor({ profileId: null, mode: "visitor" }, work);

/** Runs as the system and bypasses row-level security. Callers must have checked permission first. */
export const asSystem = <T>(work: (tx: Tx) => Promise<T>): Promise<T> => start(work);
