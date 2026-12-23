"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { startDepositAction } from "@/app/(site)/me/actions";

/** Opens Razorpay's own window. We never see card details, and a success message here proves nothing: only the webhook confirms the seat. */
export function PayDeposit({ applicationId, amount }: { applicationId: string; amount: string }) {
  const router = useRouter(), [busy, setBusy] = useState(false), [error, setError] = useState(""), [waiting, setWaiting] = useState(false);
  useEffect(() => { if (!waiting) return; const t = setInterval(() => router.refresh(), 3000); return () => clearInterval(t); }, [waiting, router]);
  async function pay() {
    setBusy(true); setError("");
    const r = await startDepositAction(applicationId);
    if (r.go) { router.push(r.go); return; }
    if (!r.order) { setError(r.error ?? "The payment could not start. Please try again."); setBusy(false); return; }
    const o = r.order;
    try {
      await new Promise<void>((ok, no) => {
        if ("Razorpay" in window) { ok(); return; }
        const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => ok(); s.onerror = () => no(new Error("blocked")); document.head.append(s);
      });
      const Checkout = (window as unknown as { Razorpay: new (o: object) => { open(): void } }).Razorpay;
      new Checkout({ key: o.key, order_id: o.orderId, amount: o.amount, currency: "INR", name: "Hacker House Gurgaon", description: `Refundable deposit: ${o.title}`, prefill: { name: o.name, email: o.email }, theme: { color: "#11143F" }, handler: () => setWaiting(true), modal: { ondismiss: () => setBusy(false) } }).open();
    } catch { setError("The payment window did not load. Turn off any content blocker for this page and try again."); setBusy(false); }
  }
  return <div className="flex flex-col gap-3">{waiting ? <p role="status" className="notice notice-warn">Payment sent. We are waiting for the bank to confirm it. This page updates by itself.</p> : <button type="button" className="btn" onClick={pay} disabled={busy}>{busy ? "Opening the payment window…" : `Pay the ${amount} deposit`}</button>}{error ? <p role="alert" className="notice notice-bad">{error}</p> : null}</div>;
}
