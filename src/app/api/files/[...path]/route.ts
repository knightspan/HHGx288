import { readLocal } from "@/adapters/storage";
/* Local stand-in for Supabase's signed links. */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const q = new URL(req.url).searchParams, file = await readLocal((await params).path.join("/"), q.get("until") ?? "", q.get("sig") ?? "").catch(() => null);
  return file ? new Response(new Uint8Array(file), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=600" } }) : new Response("Not found", { status: 404 });
}
