import type { Instrumentation } from "next";

/** Says once, at the start, what a hosted copy still needs. Names only, never values. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { env, missingSettings } = await import("./lib/env");
  const missing = missingSettings(env);
  if (missing.length) console.warn(`[settings] Running as ${env.APP_ENV}. Missing:\n${missing.map((m) => `  - ${m}`).join("\n")}\nSee docs/DEPLOY.md.`);
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("./adapters/errors");
  /* The path is trimmed so private link tokens never reach the error tracker. */
  await reportError(error, { route: context.routePath, kind: context.routeType, path: request.path.split("?")[0]!.replace(/\/(p|crew)\/.+/, "/$1/…") });
};
