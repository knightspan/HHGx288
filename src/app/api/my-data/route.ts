import { getActor } from "@/lib/server";
import { exportMyData } from "@/lib/services/privacy";
import { underLimit } from "@/adapters/rate-limit";
export async function GET() {
  const a = await getActor();
  if (!a.profileId) return new Response("Sign in first", { status: 401 });
  if (!(await underLimit("my-data", a.profileId, 10, 3600))) return new Response("Please wait an hour and try again", { status: 429 });
  return new Response(JSON.stringify(await exportMyData(a), null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="my-hacker-house-data.json"', "Cache-Control": "no-store" } });
}
