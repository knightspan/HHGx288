import { uuid } from "@/lib/server";
import { unsubscribe } from "@/lib/services/privacy";
/* RFC 8058 one-click unsubscribe. Mail apps post here without showing a page. */
export async function POST(req: Request) {
  const q = new URL(req.url).searchParams, p = q.get("p") ?? "";
  return uuid.safeParse(p).success && (await unsubscribe(p, q.get("s") ?? "")) ? new Response("Unsubscribed") : new Response("Bad link", { status: 400 });
}
