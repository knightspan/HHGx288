"use server";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { fakeWebhook } from "@/adapters/payments";
import { asSystem } from "@/db/client";
import { payments, profiles } from "@/db/schema";
import { UserError } from "@/lib/errors";
import { formData, run, setSessionCookie, type ActionState } from "../(site)/action-kit";
import { startSession } from "@/lib/services/access";
import { tick } from "@/lib/services/jobs";
import { newToken } from "@/lib/tokens";
import { devOnly } from "./guard";

export const becomeAction = async (_: ActionState, f: FormData): Promise<ActionState> => run(async () => {
  devOnly();
  const v = formData(f);
  await setSessionCookie(await asSystem(async (tx) => {
    const [p] = await tx.select().from(profiles).where(eq(profiles.email, v.email ?? ""));
    if (!p) throw new UserError("Run pnpm db:seed:demo first.");
    return startSession(tx, p.id, v.mode === "guest" ? "guest" : "member", { verified: true });
  }));
  redirect(v.to?.startsWith("/") ? v.to : "/me");
});
/** Plays the part of Razorpay: sends the same signed webhook the real service would. */
export const payAction = async (_: ActionState, f: FormData): Promise<ActionState> => run(async () => {
  devOnly();
  const v = formData(f), [p] = await asSystem((tx) => tx.select().from(payments).where(eq(payments.orderId, v.orderId ?? "")));
  if (!p) throw new UserError("Unknown order.");
  const entity = { id: `pay_fake_${newToken(9)}`, order_id: p.orderId, amount: p.amountPaise, currency: "INR" };
  await fakeWebhook(v.outcome === "fail" ? "payment.failed" : "payment.captured", { payment: { entity } });
  redirect(v.back?.startsWith("/me/") ? v.back : "/me");
});
export const tickAction = async (_: ActionState, _f: FormData): Promise<ActionState> => run(async () => { devOnly(); return { message: JSON.stringify(await tick()) }; });
