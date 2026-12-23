import { and, asc, eq, lte, or, isNull, sql } from "drizzle-orm";
import { asSystem, type Tx } from "../../db/client";
import { emailLog, emailTemplates, profiles } from "../../db/schema";
import { sendEmail } from "../../adapters/email";
import { env } from "../env";
import { hmac } from "../tokens";
import { type Template, TEMPLATES, type TemplateKey } from "../../emails/templates";

export const fill = (text: string, vars: Record<string, string>) => text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? "");

export interface Mail {
  template: TemplateKey; to: string; profileId?: string | null; eventId?: string | null;
  vars: Record<string, string>; path?: string; sendAt?: Date; dedupeKey?: string;
}

/** Puts an email in the outbox inside the caller's transaction, so it exists only if the change it describes does. */
export async function queueEmail(tx: Tx, m: Mail) {
  const base: Template = TEMPLATES[m.template];
  const [custom] = await tx.select().from(emailTemplates)
    .where(and(eq(emailTemplates.key, m.template), or(m.eventId ? eq(emailTemplates.eventId, m.eventId) : undefined, isNull(emailTemplates.eventId))))
    .orderBy(sql`${emailTemplates.eventId} is null`).limit(1);
  let unsubscribeUrl: string | null = null;
  if (base.category === "marketing") {
    if (!m.profileId) return;
    const [p] = await tx.select({ ok: profiles.marketingOptIn }).from(profiles).where(eq(profiles.id, m.profileId));
    if (!p?.ok) return;
    unsubscribeUrl = `${env.SITE_URL}/unsubscribe?p=${m.profileId}&s=${hmac(`unsubscribe:${m.profileId}`)}`;
  }
  await tx.insert(emailLog).values({
    eventId: m.eventId ?? null, profileId: m.profileId ?? null, toEmail: m.to, template: m.template, category: base.category,
    subject: fill(custom?.subject ?? base.subject, m.vars), body: fill(custom?.body ?? base.body, m.vars),
    actionLabel: base.action ? fill(base.action, m.vars) : null, actionUrl: m.path ? `${env.SITE_URL}${m.path}` : null, unsubscribeUrl,
    sendAt: m.sendAt ?? new Date(), dedupeKey: m.dedupeKey ?? null,
  }).onConflictDoNothing({ target: emailLog.dedupeKey });
}

/** Sends what is due. Safe to run from several places at once: each email is claimed before it is sent. */
export async function drainEmails(limit = 40): Promise<number> {
  const due = await asSystem(async (tx) => {
    const rows = await tx.select({ id: emailLog.id }).from(emailLog)
      .where(and(eq(emailLog.status, "queued"), lte(emailLog.sendAt, sql`now()`))).orderBy(asc(emailLog.sendAt)).limit(limit).for("update", { skipLocked: true });
    if (!rows.length) return [];
    return tx.update(emailLog).set({ status: "sending", attempts: sql`${emailLog.attempts} + 1` })
      .where(sql`${emailLog.id} in ${rows.map((r) => r.id)}`).returning();
  });
  for (const m of due) {
    const r = await sendEmail({ id: m.id, to: m.toEmail, subject: m.subject, body: m.body, actionLabel: m.actionLabel, actionUrl: m.actionUrl, unsubscribeUrl: m.unsubscribeUrl });
    await asSystem((tx) => tx.update(emailLog).set(
      r.ok ? { status: r.captured ? "captured" : "sent", providerId: r.id, sentAt: new Date(), error: null, ...(r.captured ? {} : { actionUrl: null }) }
        : { status: m.attempts >= 4 ? "failed" : "queued", error: r.error, sendAt: new Date(Date.now() + m.attempts * 10 * 60_000) },
    ).where(eq(emailLog.id, m.id)));
  }
  return due.length;
}
