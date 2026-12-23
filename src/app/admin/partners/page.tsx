import { desc, eq, isNull, sql } from "drizzle-orm";
import Link from "@/components/ui/link";
import { enquiryDoneAction, partnerAction } from "../actions";
import { Block, Meter, Table, Tag } from "@/components/admin/ui";
import { ActionButton, ActionForm } from "@/components/ui/form";
import { asActor, asSystem } from "@/db/client";
import { events, PARTNER_STAGES, partnerEnquiries, partners, sponsorships } from "@/db/schema";
import { isStaff } from "@/lib/actor";
import { rupees } from "@/lib/money";
import { requireStaffPage } from "@/lib/server";
import { stamp } from "@/lib/time";
export const metadata = { title: "Partners" };
export default async function Partners() {
  const a = await requireStaffPage(null), evs = (await asSystem((tx) => tx.select().from(events).orderBy(desc(events.startsAt)))).filter((e) => isStaff(a, e.id) && !["archived", "cancelled"].includes(e.status));
  const { deals, idle, asks } = await asActor(a, async (tx) => ({ deals: await tx.select({ s: sponsorships, p: partners }).from(sponsorships).innerJoin(partners, eq(partners.id, sponsorships.partnerId)).orderBy(desc(sponsorships.amountPaise)), idle: await tx.select().from(partners).where(sql`not exists (select 1 from sponsorships s where s.partner_id = ${partners.id})`).orderBy(partners.name), asks: await tx.select().from(partnerEnquiries).where(isNull(partnerEnquiries.handledAt)).orderBy(desc(partnerEnquiries.createdAt)) }));
  const title = new Map(evs.map((e) => [e.id, e.title])), committed = (id: string) => deals.filter((d) => d.s.eventId === id && ["committed", "paid"].includes(d.s.stage)).reduce((n, d) => n + d.s.amountPaise, 0);
  return <><h1 className="mb-4">Partners</h1>
    {asks.length ? <Block title={`New enquiries (${asks.length})`}><ul className="grid gap-3 lg:grid-cols-2">{asks.map((q) => <li key={q.id} className="card"><h3>{q.company}</h3><p>{q.name}, <a className="link" href={`mailto:${q.email}`}>{q.email}</a></p><p className="text-[14px]">{stamp(q.createdAt)}{q.packageName ? `, asked about: ${q.packageName}` : ""}</p><p className="my-2 whitespace-pre-line">{q.message}</p><ActionButton action={enquiryDoneAction} values={{ id: q.id }} className="btn btn-white">Answered</ActionButton></li>)}</ul></Block> : null}
    <Block title="Money against target"><div className="card flex flex-col gap-5">{evs.length ? evs.map((e) => <Meter key={e.id} label={e.title} value={committed(e.id)} target={e.budgetTargetPaise} money />) : "No events yet."}</div></Block>
    <Block title="Pipeline"><div className="flex flex-col gap-5">{PARTNER_STAGES.map((stage) => { const list = deals.filter((d) => d.s.stage === stage && title.has(d.s.eventId)); return list.length ? <div key={stage}><h3 className="mb-2 flex items-center gap-3"><Tag s={stage} /> {list.length} {list.length === 1 ? "partner" : "partners"}, {rupees(list.reduce((n, d) => n + d.s.amountPaise, 0))}</h3><Table caption={stage} head={["Partner", "Event", "Package", "Amount", "Next step", "Moved"]}>{list.map(({ s, p }) => <tr key={s.id}><td><Link className="link" href={`/admin/partners/${p.id}`}>{p.name}</Link></td><td>{title.get(s.eventId)}</td><td>{s.packageName}</td><td>{rupees(s.amountPaise)}</td><td>{s.nextStep}</td><td>{stamp(s.updatedAt)}</td></tr>)}</Table></div> : null; })}{deals.length ? null : <p className="card">No partners in the pipeline yet. Add one below, then set its stage on its page.</p>}</div></Block>
    {idle.length ? <Block title="Not tied to an event yet"><p className="card flex flex-wrap gap-4">{idle.map((p) => <Link key={p.id} className="link" href={`/admin/partners/${p.id}`}>{p.name}</Link>)}</p></Block> : null}
    <Block title="Add a partner"><div className="card max-w-[640px]"><ActionForm action={partnerAction} submit="Add" fields={[{ name: "name", label: "Company" }, { name: "website", label: "Website", type: "url", optional: true }, { name: "notes", label: "Notes", type: "textarea", optional: true }]} /></div></Block></>;
}
