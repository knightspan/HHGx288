import { ics } from "@/lib/ics";
import { getEvent } from "@/lib/queries";
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const d = await getEvent((await params).slug);
  if (!d) return new Response("Not found", { status: 404 });
  return new Response(ics(d.event), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${d.event.slug}.ics"` } });
}
