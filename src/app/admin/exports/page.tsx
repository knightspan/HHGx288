import { desc } from "drizzle-orm";
import { Block } from "@/components/admin/ui";
import { asSystem } from "@/db/client";
import { events } from "@/db/schema";
import { isAdmin, isStaff } from "@/lib/actor";
import { EVENT_RAW, GLOBAL_RAW, READY } from "@/lib/admin/exports";
import { requireStaffPage } from "@/lib/server";
const nice = (t: string) => t.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
export const metadata = { title: "Exports" };
export default async function Exports({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const a = await requireStaffPage(null), list = (await asSystem((tx) => tx.select({ id: events.id, title: events.title }).from(events).orderBy(desc(events.startsAt)))).filter((e) => isStaff(a, e.id)), wanted = (await searchParams).event, e = list.find((x) => x.id === wanted) ?? list[0];
  const link = (t: string, event = true) => `/api/admin/export?table=${t}${event && e ? `&event=${e.id}` : ""}`;
  return <><h1 className="mb-2">Exports</h1><p className="notice mb-6 max-w-[80ch] font-normal"><strong>Every download is written to the log with your name.</strong> These files hold personal details. Keep them off shared drives, and delete them after use. Never send a list to a partner, except the opt-in list below, and only to the partner named in it.</p>
    {e ? <><form className="mb-6 flex flex-wrap items-end gap-3"><label className="font-bold">Event<select className="input block" name="event" defaultValue={e.id}>{list.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label><button className="btn">Show</button></form>
      <Block title={`Ready-made lists: ${e.title}`}><ul className="grid gap-3 md:grid-cols-2">{Object.entries(READY).map(([k, r]) => <li key={k} className="card flex flex-col items-start gap-2"><h3>{r.label}</h3><p>{r.help}</p><a className="btn" href={link(k)} download>Download CSV</a></li>)}</ul></Block>
      <Block title="Tables for this event"><ul className="flex flex-wrap gap-2">{EVENT_RAW.map((t) => <li key={t}><a className="btn btn-white" href={link(t)} download>{nice(t)}</a></li>)}</ul></Block></> : <p className="card mb-6">No events yet.</p>}
    {isAdmin(a) ? <Block title="Tables across all events" help="Admins only. Times are in UTC and money is in paise in these."><ul className="flex flex-wrap gap-2">{[...GLOBAL_RAW, ...EVENT_RAW].map((t) => <li key={t}><a className="btn btn-white" href={link(t, false)} download>{nice(t)}</a></li>)}</ul></Block> : null}</>;
}
