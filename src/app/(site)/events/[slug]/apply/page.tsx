import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound, redirect } from "next/navigation";
import { applyAction, rsvpAction } from "../../../actions";
import { Notice, PageHero, Section } from "@/components/site/chrome";
import { BotCheck } from "@/components/ui/bits";
import { ActionForm, type Field, FieldGrid } from "@/components/ui/form";
import { asActor } from "@/db/client";
import { applications, profiles, registrations } from "@/db/schema";
import { mainAction } from "@/lib/domain/event-state";
import { env } from "@/lib/env";
import { rupees } from "@/lib/money";
import { getEvent, placesTaken } from "@/lib/queries";
import { getActor } from "@/lib/server";
import { dateRange, stamp } from "@/lib/time";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = await getEvent((await params).slug); return d ? { title: `${d.event.settings.entry === "rsvp" ? "Save a place" : "Apply"}: ${d.event.title}`, robots: { index: false } } : {}; }

export default async function Apply({ params }: P) {
  const d = await getEvent((await params).slug);
  if (!d) notFound();
  const e = d.event, a = await getActor(), action = mainAction(e), isRsvp = e.settings.entry === "rsvp";
  const me = a.profileId ? await asActor(a, async (tx) => ({
    p: (await tx.select().from(profiles).where(eq(profiles.id, a.profileId!)))[0],
    r: (await tx.select().from(registrations).where(and(eq(registrations.eventId, e.id), eq(registrations.profileId, a.profileId!))))[0],
    a: (await tx.select().from(applications).where(and(eq(applications.eventId, e.id), eq(applications.profileId, a.profileId!))))[0],
  })) : null;
  if (me?.r && !["cancelled", "declined"].includes(me.r.status)) redirect(`/me/${e.slug}`);
  if (me?.a && !["draft", "submitted"].includes(me.a.status)) redirect(`/me/${e.slug}`);
  const full = isRsvp && (await placesTaken(e)) >= e.capacity;
  const legal: Field[] = [
    { name: "terms", type: "checkbox", label: <>I have read the <Link className="link" href="/code-of-conduct" target="_blank">code of conduct</Link> and the <Link className="link" href="/privacy" target="_blank">privacy notice</Link>, and I agree to them.</> },
    { name: "marketing", type: "checkbox", optional: true, label: "Tell me about future events.", why: "Optional. One tap unsubscribes you." },
  ];
  const you: Field[] = [
    { name: "name", label: "Name", autoComplete: "name", half: true, defaultValue: me?.p?.name, why: isRsvp ? "For your name tag and the door." : "Reviewers never see it." },
    { name: "email", label: "Email", type: "email", autoComplete: "email", half: true, defaultValue: me?.p?.email, why: "Your private pass link goes here. No password, no account." },
  ];
  const rsvpFields: Field[] = [
    { name: "eventId", label: "", type: "hidden", defaultValue: e.id }, { name: "slug", label: "", type: "hidden", defaultValue: e.slug }, ...you,
    { name: "phone", label: "Phone", type: "tel", autoComplete: "tel", half: true, defaultValue: me?.p?.phone, why: "Only for urgent changes on the day." },
    { name: "city", label: "City", autoComplete: "address-level2", half: true, defaultValue: me?.p?.city, why: "So we know how far people travel." },
    { name: "building", label: e.settings.askBuilding || "What are you building? One line.", why: "It goes on your name tag, so people know what to ask you.", placeholder: "A line judge made from an old phone" },
    { name: "isAdult", type: "checkbox", optional: true, label: "I am 18 or over.", why: "Leave this empty if you are younger. You can still come once we have a consent form signed by your parent or guardian." }, ...legal,
  ];
  const demoFields: Field[] = [
    { name: "demoTitle", label: "Demo title", optional: true }, { name: "demoSummary", label: "Two sentences on what we will see", type: "textarea", rows: 3, optional: true }, { name: "demoLink", label: "Link", type: "url", optional: true, placeholder: "https://" },
  ];
  const applyFields: Field[] = [
    { name: "eventId", label: "", type: "hidden", defaultValue: e.id }, { name: "slug", label: "", type: "hidden", defaultValue: e.slug },
    { name: "buildLink", label: e.settings.askBuild || "Link to one thing you built", type: "url", placeholder: "https://", defaultValue: me?.a?.buildLink, why: "Reviewers open this first. Your name may show on the page behind it, and we tell them to ignore that." },
    { name: "hardPart", label: e.settings.askHard || "What was hard about it?", type: "textarea", maxWords: 80, defaultValue: me?.a?.hardPart, why: "The part that made you want to quit is the part we want to read." },
    { name: "willShip", label: e.settings.askShip || "What will you ship in 48 hours?", type: "textarea", maxWords: 80, defaultValue: me?.a?.willShip, why: "Small and finished beats big and nearly." },
    { name: "teammates", label: "Teammates' names", optional: true, defaultValue: me?.a?.teammates, why: `Leave this empty if you are solo. Teams have up to ${e.settings.teamSize}, and each person applies separately.` }, ...you,
    { name: "city", label: "City", autoComplete: "address-level2", half: true, defaultValue: me?.a?.city || me?.p?.city, why: "To plan beds and arrivals. Reviewers never see it." },
    { name: "needsBed", type: "checkbox", optional: true, label: "I need a bed", defaultChecked: me?.a?.needsBed, why: "For people coming from outside Gurgaon. It does not affect the decision." },
    ...(e.depositPaise ? [{ name: "needsWaiver", type: "checkbox" as const, optional: true, label: `Please waive the ${rupees(e.depositPaise)} deposit`, defaultChecked: me?.a?.needsWaiver, why: "No reason needed. Reviewers do not see this." }] : []),
    { name: "isAdult", type: "checkbox", label: "I will be 18 or over on the first day.", why: "The event runs overnight." }, ...legal,
  ];
  return (
    <>
      <PageHero title={!action.href ? action.label : isRsvp ? (full ? "Join the waitlist" : "Save my place") : "Show us one thing you built"} intro={<>{e.title}. {dateRange(e.startsAt, e.endsAt)}, {e.venueName}, Gurgaon.</>} />
      <main id="main"><Section tone="ivory" tight><div className="mx-auto max-w-[760px]">
        {!action.href || e.status !== "open" ? (
          <div className="flex flex-col gap-6"><Notice tone="warn">{action.label}.{e.applyOpensAt && e.applyOpensAt > new Date() ? ` The form opens ${stamp(e.applyOpensAt)}.` : ""}</Notice><div><Link className="btn" href={`/events/${e.slug}`}>Back to the event</Link></div></div>
        ) : <>
          {full ? <div className="mb-8"><Notice tone="warn">Every place is taken right now. Join the waitlist and we will offer you the next one that opens. You get {e.settings.waitlistOfferHours} hours to say yes.</Notice></div> : null}
          {!isRsvp ? <p className="mb-8 text-[22px] font-bold">One link, two short answers. It takes about two minutes. We do not ask for a college, a CV, an employer, a follower count or a photo.{e.applyClosesAt ? ` Applications close ${stamp(e.applyClosesAt)}.` : ""}</p> : null}
          <ActionForm action={isRsvp ? rsvpAction : applyAction} fields={isRsvp ? rsvpFields : applyFields} submit={isRsvp ? (full ? "Join the waitlist" : "Save my place") : me?.a?.status === "submitted" ? "Update my application" : "Send my application"} extra={<>
            {isRsvp && e.settings.demoSlots > 0 ? <details className="card !bg-rose"><summary className="text-[22px] font-extrabold">Want to demo? Propose it here.</summary><p className="mt-3 mb-5">Five minutes, live things only, no slides. Organisers pick {e.settings.demoSlots}.</p><FieldGrid fields={demoFields} /></details> : null}
            <BotCheck siteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} /></>} />
          <p className="mt-8 text-[17px]">You do not need an account. We store what you type here to run this event. <Link className="link" href="/privacy">What we keep, and for how long</Link>.</p>
        </>}
      </div></Section></main>
    </>
  );
}
