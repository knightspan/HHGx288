import { exportRows } from "@/lib/admin/exports";
import { toCsv } from "@/lib/domain/csv";
import { NotAllowed, UserError } from "@/lib/errors";
import { getActor, limit, uuid } from "@/lib/server";
import { dayKey } from "@/lib/time";
export async function GET(req: Request) {
  /* A link on another site must not be able to trigger a download that gets written to the log. */
  if ((req.headers.get("sec-fetch-site") ?? "same-origin") === "cross-site") return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams, event = q.get("event");
  try {
    const a = await getActor(); await limit("export", 60, 600, a.profileId ?? "visitor");
    const { name, rows } = await exportRows(a, q.get("table") ?? "", event ? uuid.parse(event) : null);
    return new Response(toCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}-${dayKey(new Date())}.csv"`, "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof UserError) return new Response(e.message, { status: 429 });
    if (e instanceof NotAllowed || (e as Error).name === "ZodError") return new Response("Not found", { status: 404 });
    throw e;
  }
}
