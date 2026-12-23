import { z } from "zod";
import { underLimit } from "@/adapters/rate-limit";
import { NotAllowed } from "@/lib/errors";
import { getEvent } from "@/lib/queries";
import { getActor } from "@/lib/server";
import { doorData, syncScans } from "@/lib/services/checkin";
type P = { params: Promise<{ slug: string }> };
const no = () => Response.json({ error: "not allowed" }, { status: 403 });
const scans = z.object({ scans: z.array(z.object({ clientId: z.uuid(), codeHash: z.string().regex(/^[0-9a-f]{64}$/), at: z.iso.datetime(), device: z.string().max(60).optional(), mealId: z.uuid().nullish() })).max(200) });
/* GET: names, ticket kinds and check-in state, and nothing else. POST: scans collected on a phone, online or not. */
async function guarded(slug: string, work: (a: Awaited<ReturnType<typeof getActor>>, eventId: string) => Promise<unknown>) {
  const a = await getActor(), d = await getEvent(slug);
  if (!a.profileId || !d) return no();
  if (!(await underLimit("door", a.profileId, 600, 60))) return Response.json({ error: "slow down" }, { status: 429 });
  try { return Response.json(await work(a, d.event.id), { headers: { "Cache-Control": "no-store" } }); } catch (e) { if (e instanceof NotAllowed) return no(); throw e; }
}
export async function GET(_: Request, { params }: P) { return guarded((await params).slug, doorData); }
export async function POST(req: Request, { params }: P) {
  const body = scans.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "bad request" }, { status: 400 });
  return guarded((await params).slug, async (a, id) => ({ results: await syncScans(a, id, body.data.scans) }));
}
