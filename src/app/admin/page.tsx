import { desc, inArray } from "drizzle-orm";
import Link from "@/components/ui/link";
import { Table, Tag } from "@/components/admin/ui";
import { asSystem } from "@/db/client";
import { events } from "@/db/schema";
import { isAdmin } from "@/lib/actor";
import { eventNumbers } from "@/lib/admin/event";
import { TYPE_LABEL } from "@/lib/domain/event-state";
import { rupees } from "@/lib/money";
import { requireStaffPage } from "@/lib/server";
import { shortRange } from "@/lib/time";
export const metadata = { title: "Overview" };
export default async function Overview() {
  const a = await requireStaffPage(null), mine = a.roles.filter((r) => r.role === "organiser").map((r) => r.eventId);
  const list = await asSystem((tx) => tx.select().from(events).where(isAdmin(a) ? undefined : inArray(events.id, mine)).orderBy(desc(events.startsAt)));
  const rows = await Promise.all(list.map(async (e) => ({ e, n: await eventNumbers(e.id) })));
  const todo = rows.flatMap(({ e, n }) => { const u = `/admin/events/${e.id}`; return [n.pending && [`${n.pending} RSVPs need a decision`, `${u}/people`], n.toRead && [`${n.toRead} applications are not decided`, `${u}/applications`], n.refundsDue && [`${n.refundsDue} deposits are ready to refund`, `${u}/money`], n.conflicts && [`${n.conflicts} check-in conflicts to look at`, `${u}/people#conflicts`], e.status === "draft" && ["Still a draft. Check it and announce it", `${u}/settings`], n.go.some((g) => !g.done) && !["ended", "archived", "cancelled"].includes(e.status) && [`${n.go.filter((g) => !g.done).length} go or no-go checks open`, `${u}#go`], n.judging.all > n.judging.done && e.status === "live" && [`Judging ${n.judging.done} of ${n.judging.all}`, `${u}/judging`]].filter(Boolean).map((x) => ({ e, text: (x as string[])[0]!, href: (x as string[])[1]! })); });
  return <><div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1>Overview</h1><Link href="/admin/events/new" className="btn">New event</Link></div>
    <h2 className="mb-3">To do</h2>{todo.length ? <ul className="mb-9 grid gap-2 md:grid-cols-2 lg:grid-cols-3">{todo.map((t) => <li key={t.href + t.text}><Link href={t.href} className="card block no-underline hover:bg-[#fffaf1]"><strong>{t.text}</strong><br />{t.e.title}</Link></li>)}</ul> : <p className="card mb-9">Nothing is waiting for you.</p>}
    <h2 className="mb-3">Events</h2><Table caption="Events" head={["Event", "When", "Status", "Applied", "Coming", "Waitlist", "Inside", "Deposits held", "Refunds due"]} empty={rows.length ? undefined : "No events yet. Create the first one."}>{rows.map(({ e, n }) => <tr key={e.id}><td><Link className="link" href={`/admin/events/${e.id}`}>{e.title}</Link><br />{TYPE_LABEL[e.type]}</td><td className="whitespace-nowrap">{shortRange(e.startsAt, e.endsAt)}</td><td><Tag s={e.status} /></td><td>{e.settings.entry === "application" ? n.applications : "RSVP"}</td><td className="whitespace-nowrap">{n.coming} of {e.capacity}</td><td>{n.waitlist}</td><td>{n.inside}</td><td>{rupees(n.held)}</td><td>{n.refundsDue}</td></tr>)}</Table></>;
}
