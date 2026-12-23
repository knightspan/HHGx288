import { eq } from "drizzle-orm";
import { Resend } from "resend";
import { asSystem } from "@/db/client";
import { emailLog, webhookEvents } from "@/db/schema";
import { env } from "@/lib/env";
const STATUS: Record<string, "delivered" | "bounced" | "failed"> = { "email.delivered": "delivered", "email.bounced": "bounced", "email.complained": "bounced", "email.failed": "failed" };
/* Delivery and bounce reports. Signed by Resend, and each event is counted once. */
export async function POST(req: Request) {
  if (!env.RESEND_WEBHOOK_SECRET) return new Response("Not configured", { status: 404 });
  const payload = await req.text(), id = req.headers.get("svix-id") ?? "";
  let event: { type: string; data: { email_id?: string; bounce?: { message?: string } } };
  try { event = new Resend(env.RESEND_API_KEY ?? "re_unused").webhooks.verify({ payload, webhookSecret: env.RESEND_WEBHOOK_SECRET, headers: { id, timestamp: req.headers.get("svix-timestamp") ?? "", signature: req.headers.get("svix-signature") ?? "" } }) as unknown as typeof event; }
  catch { return new Response("Bad signature", { status: 400 }); }
  const status = STATUS[event.type], mail = event.data.email_id;
  await asSystem(async (tx) => {
    const [fresh] = await tx.insert(webhookEvents).values({ id: `resend:${id}`, provider: "resend", type: event.type }).onConflictDoNothing().returning();
    if (fresh && status && mail) await tx.update(emailLog).set({ status, error: status === "delivered" ? null : event.data.bounce?.message ?? event.type }).where(eq(emailLog.providerId, mail));
  });
  return Response.json({ ok: true });
}
