import { NextResponse } from "next/server";
import { underLimit } from "@/adapters/rate-limit";
import { env } from "@/lib/env";
import { clientIp, getActor, safeNext, setSessionCookie } from "@/lib/server";
import { openPass, passOwner } from "@/lib/services/access";

/* The private link in our emails. It opens the owner's own pass, and only paths on this site can follow it. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, next = safeNext(new URL(req.url).searchParams.get("to"));
  const go = (path: string) => NextResponse.redirect(new URL(path, env.SITE_URL), { status: 303, headers: { "Cache-Control": "no-store" } });
  if (!(await underLimit("pass", await clientIp(), 60, 600))) return go("/signin?why=slow");
  const owner = await passOwner(token), a = await getActor();
  if (!owner) return go(a.profileId ? next : `/signin?why=expired&next=${encodeURIComponent(next)}`);
  if (a.profileId !== owner || !a.verified) { const s = await openPass(token); if (s) await setSessionCookie(s); }
  return go(next);
}
