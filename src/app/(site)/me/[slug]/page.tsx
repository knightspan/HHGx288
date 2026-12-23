import { and, desc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { cancelAction, confirmFreeAction, leaveAction, offerAction, partnerConsentAction } from "../actions";
import { Notice, PageHero, Section } from "@/components/site/chrome";
import { PayDeposit } from "@/components/site/pay";
import { Ticket } from "@/components/site/ticket";
import { ActionButton } from "@/components/ui/form";
import { asActor, asSystem } from "@/db/client";
import { applications, bedAssignments, certificates, consents, demoProposals, logistics, payments, registrations, rooms, teamMembers, tickets, waitlistOffers } from "@/db/schema";
import { rupees } from "@/lib/money";
import { eventPartners, getEvent } from "@/lib/queries";
import { requirePerson } from "@/lib/server";
import { waitlistPosition } from "@/lib/services/registrations";
import { dateRange, stamp } from "@/lib/time";
import { APPLICATION_WORDS, PLACE_WORDS } from "@/lib/words";
export const metadata: Metadata = { title: "My pass", robots: { index: false } };
const DONE: Record<string, string> = { confirmed: "You are in. We emailed you this pass, so you can open it from any phone.", waitlisted: "You are on the waitlist. We emailed you a private link to this page.", pending: "Thank you. An organiser will check your RSVP and email you.", applied: "Application received. We emailed you a private link to this page." };

export default async function Pass({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ done?: string }> }) {
  const { slug } = await params, { done } = await searchParams, a = await requirePerson(`/me/${slug}`), found = await getEvent(slug);
  if (!found) notFound();
  const e = found.event, me = a.profileId;
  const d = await asActor(a, async (tx) => {
    const [r] = await tx.select().from(registrations).where(and(eq(registrations.eventId, e.id), eq(registrations.profileId, me)));
    const [app] = await tx.select().from(applications).where(and(eq(applications.eventId, e.id), eq(applications.profileId, me)));
    const bed = await tx.select({ room: rooms.name, address: rooms.address }).from(bedAssignments).innerJoin(rooms, eq(rooms.id, bedAssignments.roomId)).where(and(eq(bedAssignments.eventId, e.id), eq(bedAssignments.profileId, me)));
    return {
      r, app, bed: bed[0], ticket: (await tx.select().from(tickets).where(and(eq(tickets.eventId, e.id), eq(tickets.profileId, me), isNull(tickets.voidedAt))))[0],
      offer: r ? (await tx.select().from(waitlistOffers).where(and(eq(waitlistOffers.registrationId, r.id), isNull(waitlistOffers.outcome))))[0] : undefined,
      demo: (await tx.select().from(demoProposals).where(and(eq(demoProposals.eventId, e.id), eq(demoProposals.profileId, me))))[0], pay: (await tx.select().from(payments).where(and(eq(payments.eventId, e.id), eq(payments.profileId, me))).orderBy(desc(payments.createdAt)))[0],
      log: (await tx.select({ id: logistics.id }).from(logistics).where(and(eq(logistics.eventId, e.id), eq(logistics.profileId, me))))[0], team: (await tx.select().from(teamMembers).where(and(eq(teamMembers.eventId, e.id), eq(teamMembers.profileId, me))))[0],
      cert: (await tx.select().from(certificates).where(and(eq(certificates.eventId, e.id), eq(certificates.profileId, me))))[0], shared: await tx.select().from(consents).where(and(eq(consents.eventId, e.id), eq(consents.profileId, me), eq(consents.kind, "partner_share"))).orderBy(desc(consents.createdAt)),
    };
  });
  const { r, app } = d;
  if (!r && !app) return <><PageHero title="No pass here yet" intro={`You do not have a place at ${e.title}.`}><Link className="btn" href={`/events/${e.slug}`}>See the event</Link></PageHero><main id="main" /></>;
  const words = app ? APPLICATION_WORDS[app.status] : PLACE_WORDS[r!.status], holds = !!r && ["confirmed", "checked_in"].includes(r.status), early = ["open", "closed"].includes(e.status);
  const queue = r?.status === "waitlisted" ? (await asSystem((tx) => waitlistPosition(tx, r))) : null;
  const partners = holds ? await eventPartners(e.id) : [];
  const link = (href: string, title: string, text: string) => <li key={href} className="border-t-[5px] border-ink pt-4"><Link className="display text-[28px] leading-tight no-underline hover:underline" href={href}>{title}</Link><p>{text}</p></li>;
  return <><PageHero title={words.short} intro={<>{e.title}. {dateRange(e.startsAt, e.endsAt)}, {e.venueName}.</>} />
    <main id="main"><Section tone="ivory" tight><div className="grid items-start gap-14 lg:grid-cols-[430px_1fr]">
      <div className="flex flex-col gap-6">{holds && d.ticket ? <Ticket e={e} name={a.name || "Builder"} code={d.ticket.code} inside={r.status === "checked_in"} /> : <div className="card"><p className="text-[22px] font-bold">{words.long}</p>{queue ? <p className="mt-3">You are number <strong>{queue}</strong> in the queue.</p> : null}</div>}</div>
      <div className="flex flex-col gap-8">
        {done && DONE[done] ? <Notice tone="ok">{DONE[done]}</Notice> : null}
        {holds && r.status === "confirmed" ? <p className="text-[22px] font-bold">Take a screenshot now. The venue is a basement and the signal is weak on the stairs.</p> : null}
        {r?.isMinor && !r.guardianConsentReceived && holds ? <Notice tone="warn">You told us you are under 18. Please bring a consent form signed by your parent or guardian, or ask them to hand it to an organiser before the event.</Notice> : null}
        {d.offer && r?.status === "offered" ? <div className="card flex flex-col gap-4"><p className="text-[22px] font-extrabold">A place opened and it is yours until {stamp(d.offer.expiresAt)}.</p><div className="flex flex-wrap gap-3"><ActionButton action={offerAction} values={{ eventId: e.id, answer: "yes" }}>Yes, I am coming</ActionButton><ActionButton action={offerAction} values={{ eventId: e.id, answer: "no" }} className="btn btn-white">No, pass it on</ActionButton></div></div> : null}
        {app?.status === "accepted" ? <div className="card flex flex-col gap-4"><p className="text-[22px] font-extrabold">Confirm your seat by {app.confirmBy ? stamp(app.confirmBy) : "the deadline"}.</p>
          {app.waiverGranted || !e.depositPaise ? <><p>{app.waiverGranted ? "Your deposit is waived." : "There is nothing to pay."}</p><ActionButton action={confirmFreeAction} values={{ id: app.id }}>Confirm my seat</ActionButton></>
            : <><p>The {rupees(e.depositPaise)} deposit is refunded after you check in. If you cannot come and you cancel, it is refunded as well.</p><PayDeposit applicationId={app.id} amount={rupees(e.depositPaise)} />{app.needsWaiver ? <p>You asked us to waive it. If you do not hear from us within a day, write to an organiser. Your seat waits until the time above.</p> : null}</>}</div> : null}
        {d.pay && d.pay.status !== "created" ? <p className="font-bold">Deposit: {{ paid: `${rupees(d.pay.amountPaise)} received`, failed: "payment failed", refund_due: "refund on its way for approval", refunding: "refund sent to your bank", refunded: `${rupees(d.pay.amountPaise)} refunded` }[d.pay.status]}</p> : null}
        <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {e.status === "live" || (holds && early) ? link(`/events/${e.slug}/live`, "Live page", "Schedule, news, help button. Wi-Fi details show once you are checked in.") : null}
          {holds && e.settings.overnight ? link(`/me/${e.slug}/logistics`, d.log ? "Travel, bed and food" : "Tell us about travel, bed and food", d.log ? "Saved. Change it any time before we start." : "Two minutes. We plan beds and meals from this.") : null}
          {holds && e.settings.teams ? link(`/events/${e.slug}/team`, d.team ? "Team and project" : "Create or join a team", d.team ? "Invite people, save your draft and submit." : "Solo is a team of one. You still need to create it.") : null}
          {r?.status === "checked_in" && ["ended", "archived"].includes(e.status) ? link(`/me/${e.slug}/feedback`, "Three questions", "What was best, what to fix, who you met.") : null}
          {d.cert ? link(`/certificates/${d.cert.code}`, "Certificate", "Download it, or share the page that proves it is real.") : null}
          {app && app.status === "submitted" ? link(`/events/${e.slug}/apply`, "Change my answers", "You can edit until a reviewer opens it.") : null}
        </ul>
        {d.bed ? <Notice>Your bed: {d.bed.room}{d.bed.address ? `, ${d.bed.address}` : ""}.</Notice> : null}
        {d.demo ? <Notice tone={d.demo.status === "picked" ? "ok" : ""}>{d.demo.status === "picked" ? `You are demoing "${d.demo.title}" in slot ${d.demo.slot}. Five minutes, live only.` : d.demo.status === "declined" ? `"${d.demo.title}" is not in this line-up. Please host an open table with it.` : `Demo proposed: "${d.demo.title}". Organisers pick the line-up a few days before.`}</Notice> : null}
        {partners.length ? <details className="card"><summary className="font-extrabold">Share my details with a partner</summary><p className="my-3">Off unless you turn it on, one partner at a time. They get your name, email and link. We never share anything else.</p><ul className="flex flex-col gap-3">{partners.map((p) => { const on = d.shared.find((x) => x.partnerId === p.id)?.granted; return <li key={p.id} className="flex flex-wrap items-center justify-between gap-3"><span><strong>{p.name}</strong>: {on ? "shared" : "not shared"}</span><ActionButton action={partnerConsentAction} values={{ eventId: e.id, partnerId: p.id, granted: on ? "no" : "yes" }} className="btn btn-white btn-sm">{on ? "Take it back" : `Share with ${p.name}`}</ActionButton></li>; })}</ul></details> : null}
        {early || e.status === "live" ? <div className="flex flex-wrap items-center gap-4 border-t-4 border-ink pt-6"><p className="flex-1 basis-64">Plans changed? Freeing your place lets somebody else in.</p>
          {app && ["submitted", "in_review", "accepted", "waitlisted", "confirmed"].includes(app.status) ? <ActionButton action={leaveAction} values={{ id: app.id }} className="btn btn-white" confirm={app.status === "confirmed" ? "Give up your seat? Your deposit will be refunded." : "Withdraw your application?"}>{app.status === "confirmed" ? "I can't come" : "Withdraw"}</ActionButton>
            : r && ["confirmed", "waitlisted", "pending"].includes(r.status) ? <ActionButton action={cancelAction} values={{ eventId: e.id }} className="btn btn-white">{r.status === "confirmed" ? "I can't come" : "Leave the waitlist"}</ActionButton> : null}</div> : null}
      </div></div></Section></main></>;
}
