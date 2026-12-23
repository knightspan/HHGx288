import { and, eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { signFake } from "@/adapters/payments";
import { asActor, asSystem } from "@/db/client";
import { applicationReviews, applications, auditLog, payments, profiles, refunds, tickets, webhookEvents } from "@/db/schema";
import { assignReviewers, confirmFree, decide, expireSeats, leaveEvent, moveApplication, setWaiver, submitReview } from "@/lib/services/applications";
import { closeAttendance, correctAttendance, doorData, syncScans } from "@/lib/services/checkin";
import { handlePaymentWebhook, refundBatch, refundsDue, startDeposit } from "@/lib/services/payments";
import { appRow, applyAs, makeEvent, person, regOf } from "./helpers";

const paidBody = (orderId: string, amount = 50_000) => JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: `pay_${orderId}`, order_id: orderId, amount } } } });
const evt = () => `evt_${crypto.randomUUID()}`;
async function accepted(capacity = 2) {
  const e = await makeEvent("house", { capacity });
  const org = await person("Org", { roles: [[e.id, "organiser"]] });
  const revs = [await person("R1", { roles: [[e.id, "reviewer"]] }), await person("R2", { roles: [[e.id, "reviewer"]] })];
  const p = await person("Applicant"); const a = await applyAs(p, e.id);
  await assignReviewers(org, e.id); await decide(org, e.id, [a.id], "accepted");
  return { e, org, p, a, revs };
}

describe("status changes", () => {
  it("cannot bypass the state module", async () => {
    const e = await makeEvent("house"); const a = await applyAs(await person(), e.id);
    await expect(asSystem((tx) => tx.update(applications).set({ status: "confirmed" }).where(eq(applications.id, a.id)))).rejects.toThrow();
    await expect(asSystem((tx) => moveApplication(tx, a.id, "confirmed", null))).rejects.toThrow("cannot move");
    expect((await appRow(a.id)).status).toBe("submitted");
  });
  it("allows one application per person per event", async () => {
    const e = await makeEvent("house"); const p = await person(); await applyAs(p, e.id); await applyAs(p, e.id);
    expect(await asSystem((tx) => tx.select().from(applications).where(eq(applications.eventId, e.id)))).toHaveLength(1);
  });
});

describe("blind review", () => {
  it("shows a reviewer the work and nothing about the person", async () => {
    const e = await makeEvent("house"); const org = await person("Org", { roles: [[e.id, "organiser"]] });
    const r1 = await person("R1", { roles: [[e.id, "reviewer"]] }); await person("R2", { roles: [[e.id, "reviewer"]] });
    const p = await person("Secret Name"); const a = await applyAs(p, e.id); await assignReviewers(org, e.id);
    const rows = await asActor(r1, (tx) => tx.execute(sql`select * from app.blind_queue(${e.id})`));
    expect(rows).toHaveLength(1);
    const text = JSON.stringify(rows).toLowerCase();
    for (const hidden of ["secret name", p.email!, "surat", "pune", "9999999999", p.profileId!]) expect(text).not.toContain(hidden.toLowerCase());
    expect(await asActor(r1, (tx) => tx.select().from(applications).where(eq(applications.id, a.id)))).toEqual([]);
  });
  it("sends a gap of 2 or more to a third reader", async () => {
    const e = await makeEvent("house"); const org = await person("Org", { roles: [[e.id, "organiser"]] });
    const rs = [await person("1", { roles: [[e.id, "reviewer"]] }), await person("2", { roles: [[e.id, "reviewer"]] }), await person("3", { roles: [[e.id, "reviewer"]] })];
    const a = await applyAs(await person(), e.id); await assignReviewers(org, e.id);
    const reviews = await asSystem((tx) => tx.select().from(applicationReviews).where(eq(applicationReviews.applicationId, a.id)));
    expect(reviews).toHaveLength(2);
    const score = (i: number, v: number) => submitReview(rs.find((r) => r.profileId === reviews[i]!.reviewerId)!, reviews[i]!.id, { works: v, hard: 3, realistic: 3, note: "", tags: "" });
    expect((await score(0, 5)).thirdReader).toBe(false);
    expect((await score(1, 3)).thirdReader).toBe(true);
    expect(await asSystem((tx) => tx.select().from(applicationReviews).where(eq(applicationReviews.applicationId, a.id)))).toHaveLength(3);
  });
});

describe("seats and deposits", () => {
  it("never accepts more people than there are seats", async () => {
    const { e, org } = await accepted(1); const b = await applyAs(await person(), e.id); await assignReviewers(org, e.id);
    await expect(decide(org, e.id, [b.id], "accepted")).rejects.toThrow("Only 0 seats are free");
  });
  it("goes from apply to paid seat to refund", async () => {
    const { e, p, a } = await accepted();
    const order = await startDeposit(p, a.id);
    expect((await startDeposit(p, a.id)).orderId).toBe(order.orderId);
    expect((await appRow(a.id)).status).toBe("accepted");
    const body = paidBody(order.orderId), id = evt();
    expect(await handlePaymentWebhook(body, "bad", id)).toBe("bad_signature");
    expect((await appRow(a.id)).status).toBe("accepted");
    expect(await handlePaymentWebhook(body, signFake(body), id)).toBe("ok");
    expect(await handlePaymentWebhook(body, signFake(body), id)).toBe("duplicate");
    expect(await handlePaymentWebhook(body, signFake(body), evt())).toBe("ok");
    expect((await appRow(a.id)).status).toBe("confirmed");
    expect(await asSystem((tx) => tx.select().from(payments).where(eq(payments.status, "paid")))).toHaveLength(1);
    expect(await asSystem((tx) => tx.select().from(tickets).where(eq(tickets.eventId, e.id)))).toHaveLength(1);
    expect(await refundsDue(e.id)).toHaveLength(0);

    const vol = await person("Vol", { roles: [[e.id, "volunteer"]] }); const [t] = (await doorData(vol, e.id)).people;
    await syncScans(vol, e.id, [{ clientId: crypto.randomUUID(), codeHash: t!.codeHash, at: new Date().toISOString() }]);
    expect((await appRow(a.id)).status).toBe("checked_in");
    const due = await refundsDue(e.id); expect(due).toHaveLength(1);
    const org2 = await person("Org2", { roles: [[e.id, "organiser"]] });
    await expect(refundBatch(org2, e.id, [due[0]!.id])).rejects.toThrow();
    const admin = await person("Admin", { admin: true });
    /* The fake refund calls the webhook over HTTP. No server runs here, so deliver it by hand below. */
    await refundBatch(admin, e.id, [due[0]!.id]).catch(() => null);
    const [r] = await asSystem((tx) => tx.select().from(refunds));
    expect(r!.status).toBe("sent");
    const done = JSON.stringify({ event: "refund.processed", payload: { refund: { entity: { id: r!.refundId, payment_id: "x", amount: 50_000 } } } });
    expect(await handlePaymentWebhook(done, signFake(done), evt())).toBe("ok");
    expect((await asSystem((tx) => tx.select().from(payments)))[0]!.status).toBe("refunded");
    expect(await refundsDue(e.id)).toHaveLength(0);
  });
  it("records one payment when the same webhook arrives twice at once", async () => {
    const { p, a } = await accepted(); const order = await startDeposit(p, a.id); const body = paidBody(order.orderId), id = evt();
    const both = await Promise.all([handlePaymentWebhook(body, signFake(body), id), handlePaymentWebhook(body, signFake(body), id)]);
    expect(both.sort()).toEqual(["duplicate", "ok"]);
    expect(await asSystem((tx) => tx.select().from(webhookEvents).where(eq(webhookEvents.id, id)))).toHaveLength(1);
  });
  it("ignores a payment of the wrong amount", async () => {
    const { p, a } = await accepted(); const order = await startDeposit(p, a.id); const body = paidBody(order.orderId, 100);
    expect(await handlePaymentWebhook(body, signFake(body), evt())).toBe("ignored");
    expect((await appRow(a.id)).status).toBe("accepted");
  });
  it("passes an unconfirmed seat to the waitlist, and returns money that arrives late", async () => {
    const { e, org, p, a } = await accepted(1);
    const order = await startDeposit(p, a.id);
    const b = await applyAs(await person("Next"), e.id); await assignReviewers(org, e.id); await decide(org, e.id, [b.id], "waitlisted");
    await expireSeats(new Date(Date.now() + 73 * 3_600_000));
    expect((await appRow(a.id)).status).toBe("expired");
    expect((await appRow(b.id)).status).toBe("accepted");
    const body = paidBody(order.orderId); await handlePaymentWebhook(body, signFake(body), evt());
    expect((await appRow(a.id)).status).toBe("expired");
    expect((await asSystem((tx) => tx.select().from(payments).where(eq(payments.orderId, order.orderId))))[0]!.status).toBe("refund_due");
  });
  it("lets an organiser take back an offer, and nobody else", async () => {
    const { e, org, a } = await accepted(1);
    const b = await applyAs(await person("Next"), e.id); await assignReviewers(org, e.id); await decide(org, e.id, [b.id], "waitlisted");
    await expect(leaveEvent(await person("Stranger"), a.id)).rejects.toThrow();
    await leaveEvent(org, a.id);
    expect((await appRow(a.id)).status).toBe("withdrawn");
    expect((await appRow(b.id)).status).toBe("accepted");
  });
  it("confirms with a waiver, and cancelling frees the seat", async () => {
    const { e, org, p, a } = await accepted(1);
    await expect(confirmFree(p, a.id)).rejects.toThrow("deposit first");
    await setWaiver(org, e.id, a.id, true); await confirmFree(p, a.id);
    expect((await appRow(a.id)).status).toBe("confirmed");
    await leaveEvent(p, a.id); expect((await appRow(a.id)).status).toBe("cancelled");
  });
});

describe("putting attendance right", () => {
  it("gives back the deposit and the clean record of somebody the door missed", async () => {
    const { e, org, p, a, revs } = await accepted(1);
    const order = await startDeposit(p, a.id); const body = paidBody(order.orderId); await handlePaymentWebhook(body, signFake(body), evt());
    await closeAttendance(e.id);
    expect((await appRow(a.id)).status).toBe("no_show");
    expect(await refundsDue(e.id)).toHaveLength(0);
    const reg = (await regOf(e.id, p))!;
    await expect(correctAttendance(revs[0]!, e.id, reg.id)).rejects.toThrow();
    await correctAttendance(org, e.id, reg.id);
    expect((await appRow(a.id)).status).toBe("checked_in");
    expect((await regOf(e.id, p))!.status).toBe("checked_in");
    expect(await refundsDue(e.id)).toHaveLength(1);
    const [me] = await asSystem((tx) => tx.select().from(profiles).where(eq(profiles.id, p.profileId!)));
    expect(me!.noShowCount).toBe(0);
    await expect(correctAttendance(org, e.id, reg.id)).rejects.toThrow("marked as missed");
    expect(await asSystem((tx) => tx.select().from(auditLog).where(and(eq(auditLog.eventId, e.id), eq(auditLog.action, "attendance.corrected"))))).toHaveLength(1);
  });
});
