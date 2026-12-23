import { createElement } from "react";
import { env } from "../lib/env";

export interface OutgoingEmail { id: string; to: string; subject: string; body: string; actionLabel: string | null; actionUrl: string | null; unsubscribeUrl: string | null }
export type SendResult = { ok: true; captured: boolean; id: string | null } | { ok: false; error: string };

/* Real email needs both a key and EMAIL_MODE=live. Anything else is captured in email_log and shown at /dev/inbox. */
export const emailIsLive = () => env.EMAIL_MODE === "live" && !!env.RESEND_API_KEY;

export async function renderEmail(m: Omit<OutgoingEmail, "id" | "to">) {
  const [{ render }, { EmailLayout }] = await Promise.all([import("@react-email/render"), import("../emails/layout")]);
  const el = createElement(EmailLayout, m);
  const text = [m.subject, m.body, m.actionUrl ? `${m.actionLabel}: ${m.actionUrl}` : "", m.unsubscribeUrl ? `Unsubscribe: ${m.unsubscribeUrl}` : ""].filter(Boolean).join("\n\n");
  return { html: await render(el), text };
}

export async function sendEmail(m: OutgoingEmail): Promise<SendResult> {
  if (!emailIsLive()) {
    if (env.APP_ENV !== "test") console.log(`[email captured] to=${m.to} subject="${m.subject}"${m.actionUrl && env.APP_ENV === "development" ? `\n  ${m.actionUrl}` : ""}`);
    return { ok: true, captured: true, id: null };
  }
  try {
    const { Resend } = await import("resend");
    const { html, text } = await renderEmail(m);
    const { data, error } = await new Resend(env.RESEND_API_KEY).emails.send({
      from: env.EMAIL_FROM, replyTo: env.EMAIL_REPLY_TO, to: m.to, subject: m.subject, html, text,
      headers: m.unsubscribeUrl ? { "List-Unsubscribe": `<${m.unsubscribeUrl.replace("/unsubscribe?", "/api/unsubscribe?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined,
    }, { idempotencyKey: m.id });
    return error ? { ok: false, error: error.message } : { ok: true, captured: false, id: data?.id ?? null };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "send failed" }; }
}
