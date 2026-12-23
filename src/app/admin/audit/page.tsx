import { and, desc, eq, ilike, inArray, lt, or } from "drizzle-orm";
import Link from "@/components/ui/link";
import { Table } from "@/components/admin/ui";
import { asActor, asSystem } from "@/db/client";
import { auditLog, events } from "@/db/schema";
import { requireStaffPage } from "@/lib/server";
import { stamp } from "@/lib/time";
const PAGE = 100;
export const metadata = { title: "Log" };
export default async function Log({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const a = await requireStaffPage(null), sp = await searchParams, q = (sp.q ?? "").trim().slice(0, 60), like = `%${q.replace(/[%_\\]/g, "\\$&")}%`, before = sp.before && !Number.isNaN(Date.parse(sp.before)) ? new Date(sp.before) : null;
  const rows = await asActor(a, (tx) => tx.select().from(auditLog).where(and(q ? or(ilike(auditLog.action, like), ilike(auditLog.actorName, like), ilike(auditLog.subject, like)) : undefined, before ? lt(auditLog.createdAt, before) : undefined)).orderBy(desc(auditLog.createdAt)).limit(PAGE)), ids = [...new Set(rows.map((r) => r.eventId).filter((x): x is string => !!x))], names = new Map(ids.length ? (await asSystem((tx) => tx.select({ id: events.id, title: events.title }).from(events).where(ids.length === 1 ? eq(events.id, ids[0]!) : inArray(events.id, ids)))).map((e) => [e.id, e.title]) : []);
  return <><h1 className="mb-2">Log</h1><p className="mb-4 max-w-[70ch]">Every decision, refund, role change, override and export. Nobody can edit it, admins included. A report through the help button shows only that it happened, never what it said.</p><form className="mb-4 flex flex-wrap items-end gap-3"><label className="font-bold">Search<input className="input block" name="q" type="search" defaultValue={q} placeholder="refund, export, a name" /></label><button className="btn">Show</button></form>
    <Table caption="Log" head={["When", "Who", "What", "Event", "Details"]} empty={rows.length ? undefined : "Nothing matches."}>{rows.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{stamp(r.createdAt)}</td><td>{r.actorName}</td><td>{r.action.replace(/[._]/g, " ")}</td><td>{r.eventId ? names.get(r.eventId) : ""}</td><td className="max-w-[420px] break-words text-[14px]">{r.subject}{Object.keys(r.detail).length ? <span className="block">{Object.entries(r.detail).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(", ")}</span> : null}</td></tr>)}</Table>
    {rows.length === PAGE ? <p className="mt-4"><Link className="btn btn-white" href={`?${new URLSearchParams({ q, before: rows.at(-1)!.createdAt.toISOString() })}`}>Older</Link></p> : null}</>;
}
