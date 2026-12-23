import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { payAction } from "../../actions";
import { devOnly } from "../../guard";
import { ActionButton } from "@/components/ui/form";
import { asSystem } from "@/db/client";
import { events, payments } from "@/db/schema";
import { rupees } from "@/lib/money";
export default async function Checkout({ params }: { params: Promise<{ orderId: string }> }) {
  devOnly();
  const { orderId } = await params, [p] = await asSystem((tx) => tx.select({ p: payments, e: events }).from(payments).innerJoin(events, eq(events.id, payments.eventId)).where(eq(payments.orderId, orderId)));
  if (!p) notFound();
  const v = { orderId, back: `/me/${p.e.slug}` };
  return <div className="card max-w-[520px]"><h1 className="mb-3">Pretend payment window</h1><p className="mb-5">{rupees(p.p.amountPaise)} for {p.e.title}. No real money. Each button sends a signed webhook to this app, exactly as Razorpay would.</p><div className="flex flex-wrap gap-3"><ActionButton action={payAction} values={{ ...v, outcome: "ok" }}>Payment works</ActionButton><ActionButton action={payAction} values={{ ...v, outcome: "fail" }} className="btn btn-white">Payment fails</ActionButton></div></div>;
}
