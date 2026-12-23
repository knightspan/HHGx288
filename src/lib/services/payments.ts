import { and, eq, inArray, or, sql } from "drizzle-orm";
import { asSystem } from "../../db/client";
import { applications, events, payments, profiles, refunds, registrations, webhookEvents } from "../../db/schema";
import { createOrder, fetchOrderPayments, sendRefund, verifyWebhook } from "../../adapters/payments";
import { type Actor, isAdmin, mustBeAdmin, mustBePerson } from "../actor";
import { NotAllowed, UserError } from "../errors";
import { rupees } from "../money";
import { confirmSeat } from "./applications";
import { audit } from "./audit";
import { lockEvent, mailPerson } from "./registrations";

/** Creates the order on the server. Only accepted people reach this, so nobody is charged before acceptance. */
export async function startDeposit(actor: Actor, applicationId: string) {
  const me = mustBePerson(actor);
  const ready = await asSystem(async (tx) => {
    const [row] = await tx.select({ a: applications, e: events, p: profiles }).from(applications).innerJoin(events, eq(events.id, applications.eventId)).innerJoin(profiles, eq(profiles.id, applications.profileId))
      .where(and(eq(applications.id, applicationId), eq(applications.profileId, me)));
    if (!row) throw new NotAllowed();
    if (row.a.status !== "accepted" || !row.a.confirmBy || row.a.confirmBy < new Date()) throw new UserError("This seat is not waiting for a deposit.");
    if (row.a.waiverGranted || row.e.depositPaise === 0) throw new UserError("You do not need to pay a deposit.");
    const [open] = await tx.select().from(payments).where(and(eq(payments.applicationId, applicationId), eq(payments.status, "created"), eq(payments.amountPaise, row.e.depositPaise)));
    return { ...row, open };
  });
  if (ready.open) return { orderId: ready.open.orderId, amountPaise: ready.open.amountPaise, name: ready.p.name, email: ready.p.email, event: ready.e };
  const order = await createOrder({ amountPaise: ready.e.depositPaise, receipt: `dep_${applicationId.slice(0, 30)}` });
  await asSystem((tx) => tx.insert(payments).values({ eventId: ready.e.id, profileId: me, applicationId, orderId: order.id, amountPaise: ready.e.depositPaise }));
  return { orderId: order.id, amountPaise: ready.e.depositPaise, name: ready.p.name, email: ready.p.email, event: ready.e };
}

interface RazorpayEvent {
  event: string;
  payload: { payment?: { entity: { id: string; order_id: string; amount: number; currency?: string } }; refund?: { entity: { id: string; payment_id: string; amount: number } } };
}
export type WebhookOutcome = "bad_signature" | "duplicate" | "ok" | "ignored";

/** Money is real only when this function says so. The browser's success message changes nothing. */
export async function handlePaymentWebhook(rawBody: string, signature: string | null, eventId: string | null): Promise<WebhookOutcome> {
  if (!signature || !verifyWebhook(rawBody, signature)) return "bad_signature";
  if (!eventId) return "ignored";
  const body = JSON.parse(rawBody) as RazorpayEvent;
  return asSystem(async (tx) => {
    /* Same transaction as the change: if anything below fails, the event is forgotten too and Razorpay's retry works. */
    const [fresh] = await tx.insert(webhookEvents).values({ id: eventId, provider: "razorpay", type: body.event }).onConflictDoNothing().returning();
    if (!fresh) return "duplicate";
    if (body.event === "payment.captured" || body.event === "order.paid") {
      const got = body.payload.payment?.entity;
      if (!got) return "ignored";
      return (await recordPaid(tx, got)) ? "ok" : "ignored";
    }
    if (body.event === "payment.failed") {
      const got = body.payload.payment?.entity;
      if (got) await audit(tx, null, "payment.attempt_failed", { subject: got.order_id });
      return "ok";
    }
    if (body.event === "refund.processed" || body.event === "refund.failed") {
      const got = body.payload.refund?.entity;
      const [r] = got ? await tx.select().from(refunds).where(eq(refunds.refundId, got.id)).for("update") : [];
      if (!r) return "ignored";
      const worked = body.event === "refund.processed";
      await tx.update(refunds).set({ status: worked ? "processed" : "failed", updatedAt: new Date() }).where(eq(refunds.id, r.id));
      await tx.update(payments).set({ status: worked ? "refunded" : "refund_due" }).where(eq(payments.id, r.paymentId));
      return "ok";
    }
    return "ignored";
  });
}

async function recordPaid(tx: Parameters<Parameters<typeof asSystem>[0]>[0], got: { id: string; order_id: string; amount: number }): Promise<boolean> {
  const [pay] = await tx.select().from(payments).where(eq(payments.orderId, got.order_id)).for("update");
  if (!pay) return false;
  if (pay.status !== "created" && pay.status !== "failed") return true;
  if (got.amount !== pay.amountPaise) {
    await audit(tx, null, "payment.amount_mismatch", { eventId: pay.eventId, subject: pay.orderId, detail: { expected: pay.amountPaise, got: got.amount } });
    return false;
  }
  const e = await lockEvent(tx, pay.eventId);
  const [a] = await tx.select().from(applications).where(eq(applications.id, pay.applicationId!)).for("update");
  /* Paid after the seat had already moved on: keep the record and give the money back. */
  const seatStillTheirs = a?.status === "accepted";
  await tx.update(payments).set({ status: seatStillTheirs ? "paid" : "refund_due", paymentId: got.id, paidAt: new Date(), note: seatStillTheirs ? null : "paid after the seat was released" }).where(eq(payments.id, pay.id));
  await audit(tx, null, seatStillTheirs ? "payment.paid" : "payment.late", { eventId: pay.eventId, subject: pay.orderId, detail: { amount: pay.amountPaise } });
  if (seatStillTheirs) await confirmSeat(tx, e, a, null, "deposit paid");
  return true;
}

/** Deposits that should go back: people who checked in, and payments already marked refund due. */
export const refundsDue = (eventId: string) => asSystem((tx) => tx.select({
  id: payments.id, name: profiles.name, amountPaise: payments.amountPaise, status: payments.status, note: payments.note, registration: registrations.status, paidAt: payments.paidAt,
}).from(payments).innerJoin(profiles, eq(profiles.id, payments.profileId))
  .leftJoin(registrations, and(eq(registrations.eventId, payments.eventId), eq(registrations.profileId, payments.profileId)))
  .where(and(eq(payments.eventId, eventId), or(eq(payments.status, "refund_due"), and(eq(payments.status, "paid"), eq(registrations.status, "checked_in"))))).orderBy(profiles.name));

/** Sends refunds an admin has looked at and ticked. Each one is recorded before it is sent. */
export async function refundBatch(actor: Actor, eventId: string, paymentIds: string[]): Promise<{ sent: number; failed: number }> {
  mustBeAdmin(actor);
  const due = new Set((await refundsDue(eventId)).map((d) => d.id));
  const ids = paymentIds.filter((id) => due.has(id));
  if (!ids.length) throw new UserError("Select at least one deposit to refund.");
  let sent = 0, failed = 0;
  for (const id of ids) {
    const job = await asSystem(async (tx) => {
      const [p] = await tx.select().from(payments).where(and(eq(payments.id, id), inArray(payments.status, ["paid", "refund_due"]))).for("update");
      if (!p?.paymentId) return null;
      await tx.update(payments).set({ status: "refunding" }).where(eq(payments.id, id));
      const [r] = await tx.insert(refunds).values({ paymentId: id, amountPaise: p.amountPaise, approvedBy: actor.profileId! })
        .onConflictDoUpdate({ target: refunds.paymentId, set: { status: "requested", approvedBy: actor.profileId!, error: null, updatedAt: new Date() } }).returning();
      await audit(tx, actor, "refund.approved", { eventId, subject: p.paymentId, detail: { amount: p.amountPaise } });
      return { p, r: r! };
    });
    if (!job) continue;
    const result = await sendRefund({ paymentId: job.p.paymentId!, amountPaise: job.p.amountPaise, idempotencyKey: job.r.id });
    await asSystem(async (tx) => {
      if (result.ok) {
        await tx.update(refunds).set({ refundId: result.id, status: "sent", updatedAt: new Date() }).where(and(eq(refunds.id, job.r.id), eq(refunds.status, "requested")));
        await mailPerson(tx, await lockEvent(tx, eventId), job.p.profileId, "refund_sent", { vars: { amount: rupees(job.p.amountPaise) } });
        sent++;
      } else {
        await tx.update(refunds).set({ status: "failed", error: result.error, updatedAt: new Date() }).where(eq(refunds.id, job.r.id));
        await tx.update(payments).set({ status: "refund_due", note: `refund failed: ${result.error}` }).where(eq(payments.id, id));
        failed++;
      }
    });
    if (result.ok) await result.afterCommit?.();
  }
  return { sent, failed };
}

/** Daily check: asks Razorpay about every unfinished order and reports what does not match. */
export async function reconcile(): Promise<{ checked: number; mismatches: string[] }> {
  const open = await asSystem((tx) => tx.select().from(payments).where(and(inArray(payments.status, ["created", "paid"]), sql`${payments.createdAt} > now() - interval '60 days'`)));
  const mismatches: string[] = [];
  for (const p of open) {
    const theirs = await fetchOrderPayments(p.orderId);
    if (!theirs) continue;
    const captured = theirs.find((t) => t.status === "captured");
    if (p.status === "created" && captured) mismatches.push(`${p.orderId}: Razorpay has the money, we have no webhook`);
    if (p.status === "paid" && !captured) mismatches.push(`${p.orderId}: we say paid, Razorpay does not`);
  }
  if (mismatches.length) await asSystem((tx) => audit(tx, null, "payments.mismatch", { detail: { mismatches } }));
  return { checked: open.length, mismatches };
}
export const canSeeMoney = isAdmin;
