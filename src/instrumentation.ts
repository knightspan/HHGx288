import type { Instrumentation } from "next";
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("./adapters/errors");
  /* The path is trimmed so private link tokens never reach the error tracker. */
  await reportError(error, { route: context.routePath, kind: context.routeType, path: request.path.split("?")[0]!.replace(/\/(p|crew)\/.+/, "/$1/…") });
};
