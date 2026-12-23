import { env, isLocalCopy } from "../lib/env";
import { hmac, newToken, sameText } from "../lib/tokens";

/* Razorpay over its REST API, or a local fake when no keys are set. The fake sends signed webhooks to the same
   endpoint as the real service, so local work exercises the real confirmation path. The fake's secret is public on GitHub,
   so no hosted copy accepts it. */
export const paymentsAreFake = () => !env.RAZORPAY_KEY_ID;
const FAKE_SECRET = "local-webhook-secret";

function assertSafe() {
  if (paymentsAreFake() && !isLocalCopy) throw new Error("Razorpay keys are missing.");
  if (env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") && env.ALLOW_LIVE_PAYMENTS !== "yes") throw new Error("Live Razorpay keys are blocked. Set ALLOW_LIVE_PAYMENTS=yes only when the owner has approved it.");
}
async function call<T>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init.method ?? "GET", body: init.body ? JSON.stringify(init.body) : undefined, signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64")}`, "Content-Type": "application/json", ...init.headers },
  });
  if (!res.ok) throw new Error(`Razorpay ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

export async function createOrder(o: { amountPaise: number; receipt: string }): Promise<{ id: string }> {
  assertSafe();
  if (paymentsAreFake()) return { id: `order_fake_${newToken(9)}` };
  return call("/orders", { method: "POST", body: { amount: o.amountPaise, currency: "INR", receipt: o.receipt } });
}

export function verifyWebhook(rawBody: string, signature: string): boolean {
  const secret = paymentsAreFake() && isLocalCopy ? FAKE_SECRET : env.RAZORPAY_WEBHOOK_SECRET;
  return !!secret && sameText(hmac(rawBody, secret), signature);
}

export type RefundResult = { ok: true; id: string; afterCommit?: () => Promise<void> } | { ok: false; error: string };
export async function sendRefund(r: { paymentId: string; amountPaise: number; idempotencyKey: string }): Promise<RefundResult> {
  try {
    assertSafe();
    if (paymentsAreFake()) {
      const id = `rfnd_fake_${newToken(9)}`;
      return { ok: true, id, afterCommit: () => fakeWebhook("refund.processed", { refund: { entity: { id, payment_id: r.paymentId, amount: r.amountPaise } } }) };
    }
    const out = await call<{ id: string }>(`/payments/${r.paymentId}/refund`, {
      method: "POST", body: { amount: r.amountPaise, speed: "normal", receipt: r.idempotencyKey }, headers: { "X-Refund-Idempotency": r.idempotencyKey },
    });
    return { ok: true, id: out.id };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "refund failed" }; }
}

export async function fetchOrderPayments(orderId: string): Promise<{ id: string; status: string }[] | null> {
  if (paymentsAreFake()) return null;
  return (await call<{ items: { id: string; status: string }[] }>(`/orders/${orderId}/payments`)).items;
}

export const signFake = (body: string) => hmac(body, FAKE_SECRET);
export async function fakeWebhook(event: string, payload: unknown) {
  const body = JSON.stringify({ event, payload });
  await fetch(`${env.SITE_URL}/api/webhooks/razorpay`, { method: "POST", body, headers: { "x-razorpay-signature": signFake(body), "x-razorpay-event-id": `evt_fake_${newToken(9)}` } });
}
