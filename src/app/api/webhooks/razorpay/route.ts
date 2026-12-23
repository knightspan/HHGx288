import { after } from "next/server";
import { handlePaymentWebhook } from "@/lib/services/payments";
import { drainEmails } from "@/lib/services/mail";
export async function POST(req: Request) {
  const raw = await req.text(), outcome = await handlePaymentWebhook(raw, req.headers.get("x-razorpay-signature"), req.headers.get("x-razorpay-event-id"));
  if (outcome === "bad_signature") return Response.json({ error: "bad signature" }, { status: 400 });
  after(() => drainEmails().catch(() => {}));
  return Response.json({ outcome });
}
