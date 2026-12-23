import { env } from "../lib/env";
let ready: Promise<typeof import("@sentry/node")> | null = null;
/** Sends errors to Sentry when a DSN is set, and to the console otherwise. Never attaches request bodies or personal data. */
export async function reportError(error: unknown, context: Record<string, string> = {}) {
  if (!env.SENTRY_DSN) { console.error("[error]", context, error); return; }
  ready ??= import("@sentry/node").then((S) => { S.init({ dsn: env.SENTRY_DSN, environment: env.APP_ENV, tracesSampleRate: 0 }); return S; });
  const S = await ready;
  S.captureException(error, { tags: context });
  await S.flush(2000);
}
