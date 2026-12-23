import { env, isProduction } from "../lib/env";
import { reportError } from "./errors";
/** Is a person sending this form? Vercel's check when hosted there, or Cloudflare Turnstile if it has keys. With neither, it passes in development and refuses in production. */
export async function isHuman(token: string | null, ip: string | null): Promise<boolean> {
  if (env.BOT_CHECK === "vercel") {
    try { const { checkBotId } = await import("botid/server"); return !(await checkBotId()).isBot; } catch (e) { await reportError(e, { where: "bot check" }); return false; }
  }
  if (!env.TURNSTILE_SECRET_KEY) return !isProduction;
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", signal: AbortSignal.timeout(8000), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: ip ?? undefined }),
    });
    return ((await res.json()) as { success: boolean }).success;
  } catch { return false; }
}
