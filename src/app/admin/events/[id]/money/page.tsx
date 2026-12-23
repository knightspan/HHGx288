import { and, eq, inArray, sql } from "drizzle-orm";
import Link from "@/components/ui/link";
import { paymentsAreFake } from "@/adapters/payments";
import { refundAction } from "../../../actions";
import { Bulk, Pick } from "@/components/admin/bulk";
import { Block, Meter, Table, Tag, Tile, Tiles } from "@/components/admin/ui";
import { asActor, asSystem } from "@/db/client";
import { budgetLines, partners, payments, profiles, refunds, sponsorships } from "@/db/schema";
import { isAdmin } from "@/lib/actor";
import { adminEvent } from "@/lib/admin/event";
import { rupees } from "@/lib/money";
import { refundsDue } from "@/lib/services/payments";
import { stamp } from "@/lib/time";
export const metadata = { title: "Money" };
export default async function Money({ params }: { params: Promise<{ id: string }> }) {
  const { a, e } = await adminEvent((await params).id), due = await refundsDue(e.id);
  const lines = await asActor(a, (tx) => tx.select().from(budgetLines).where(eq(budgetLines.eventId, e.id)).orderBy(budgetLines.category, budgetLines.label));
  const { paid, deals } = await asSystem(async (tx) => ({ paid: await tx.select({ p: payments, name: profiles.name, refund: refunds.status, error: refunds.error }).from(payments).innerJoin(profiles, eq(profiles.id, payments.profileId)).leftJoin(refunds, eq(refunds.paymentId, payments.id)).where(and(eq(payments.eventId, e.id), sql`${payments.status} <> 'created'`)).orderBy(payments.paidAt), deals: await tx.select({ s: sponsorships, name: partners.name }).from(sponsorships).innerJoin(partners, eq(partners.id, sponsorships.partnerId)).where(and(eq(sponsorships.eventId, e.id), inArray(sponsorships.stage, ["committed", "paid"]))) }));
  const sum = (xs: number[]) => xs.reduce((x, y) => x + y, 0), planned = sum(lines.map((l) => l.plannedPaise)), actual = sum(lines.map((l) => l.actualPaise)), committed = sum(deals.map((x) => x.s.amountPaise)), at = (s: string) => paid.filter((x) => x.p.status === s);
  const list = <Table caption="Refunds due" head={[...(isAdmin(a) ? [<span key="t" className="sr-only">Select</span>] : []), "Name", "Amount", "Why", "Paid"]}>{due.map((x) => <tr key={x.id}>{isAdmin(a) ? <td><Pick id={x.id} label={`Select ${x.name}`} /></td> : null}<td>{x.name}</td><td>{rupees(x.amountPaise)}</td><td>{x.registration === "checked_in" ? "Checked in" : x.note || "Cancelled"}</td><td>{x.paidAt ? stamp(x.paidAt) : ""}</td></tr>)}</Table>;
  return <>{paymentsAreFake() ? <p className="notice notice-warn mb-5">Practice payments are on. No real money moves, in or out.</p> : null}
    <Tiles><Tile label="Partner money committed" value={rupees(committed)} href="/admin/partners" /><Tile label="Planned cost" value={rupees(planned)} /><Tile label="Actual cost" value={rupees(actual)} note={planned ? `${rupees(Math.abs(planned - actual))} ${actual > planned ? "over" : "under"} plan` : undefined} /><Tile label="Balance if the plan holds" value={rupees(committed - planned)} note="Committed money minus planned cost. Deposits are not income." /></Tiles>
    <div className="my-6 card"><Meter label="Partner money against the target" value={committed} target={e.budgetTargetPaise} money /></div>
    {e.depositPaise || paid.length ? <><Block id="refunds" title="Refunds due" help={isAdmin(a) ? "Everyone who checked in, cancelled in time, or was cancelled on. Look down the list, tick the people, then send. Banks take 5 to 7 working days." : "Only an admin can send refunds."}>{!due.length ? <p className="card">No refunds are due.</p> : isAdmin(a) ? <Bulk action={refundAction} noun={due.length === 1 ? "refund" : "refunds"} total={due.length} submit="Send refunds" confirm={`Send the ticked refunds of ${rupees(e.depositPaise)} each? This cannot be undone.`} fields={[{ name: "eventId", label: "", type: "hidden", defaultValue: e.id }]}>{list}</Bulk> : list}</Block>
      <Block title="Deposits" help={`${at("paid").length} held, ${at("refunding").length} refunds on their way, ${at("refunded").length} refunded.`}><Table caption="Deposits" head={["Name", "Amount", "Status", "Paid", "Payment ID"]} empty={paid.length ? undefined : "No deposits yet."}>{paid.map(({ p, name, refund, error }) => <tr key={p.id}><td>{name}</td><td>{rupees(p.amountPaise)}</td><td><Tag s={p.status} />{refund === "failed" ? <span className="block">Refund failed: {error}</span> : null}</td><td>{p.paidAt ? stamp(p.paidAt) : ""}</td><td className="font-mono text-[13px]">{p.paymentId}</td></tr>)}</Table></Block></> : null}
    <Block title="Budget" help={<Link className="link" href={`/admin/events/${e.id}/edit/budget`}>Add or edit budget lines</Link>}><Table caption="Budget" head={["Line", "Kind", "Planned", "Actual", "Difference", "Note"]} empty={lines.length ? undefined : "No budget lines yet."}>{lines.map((l) => <tr key={l.id}><td>{l.label}</td><td>{l.category}</td><td>{rupees(l.plannedPaise)}</td><td>{rupees(l.actualPaise)}</td><td>{l.actualPaise ? `${rupees(Math.abs(l.plannedPaise - l.actualPaise))} ${l.actualPaise > l.plannedPaise ? "over" : "under"}` : ""}</td><td>{l.note}</td></tr>)}{lines.length ? <tr><td colSpan={2}><strong>Total</strong></td><td><strong>{rupees(planned)}</strong></td><td><strong>{rupees(actual)}</strong></td><td colSpan={2} /></tr> : null}</Table></Block></>;
}
