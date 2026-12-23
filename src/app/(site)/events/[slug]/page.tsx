import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { BandAqua, C, CrownPanel, Medallion, PatternBand, Rally, Road, Skyline, Truck } from "@/components/art";
import { Faqs, Notice, PageHero, RichText, Section, UserLink } from "@/components/site/chrome";
import { MainAction, Schedule, StatusPlate } from "@/components/site/event-bits";
import { PartnerLogo } from "@/components/site/partner-logo";
import { ShareButton } from "@/components/ui/bits";
import { applications, registrations, rubricCriteria } from "@/db/schema";
import { asActor, asVisitor } from "@/db/client";
import { mainAction, TYPE_LABEL } from "@/lib/domain/event-state";
import { env } from "@/lib/env";
import { googleCalendar } from "@/lib/ics";
import { rupees } from "@/lib/money";
import { getEvent, placesTaken } from "@/lib/queries";
import { getActor } from "@/lib/server";
import { clock, dateRange, day, shortRange, stamp } from "@/lib/time";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await getEvent((await params).slug);
  if (!d) return {};
  const description = `${d.event.tagline} ${dateRange(d.event.startsAt, d.event.endsAt)}, ${d.event.venueName}, Gurgaon.`;
  return { title: { absolute: `${d.event.title}, ${shortRange(d.event.startsAt, d.event.endsAt)} | Two88, Gurgaon` }, description, alternates: { canonical: `/events/${d.event.slug}` }, openGraph: { title: d.event.title, description } };
}

export default async function EventPage({ params }: P) {
  const d = await getEvent((await params).slug);
  if (!d) notFound();
  const { event: e, tracks, sessions, people, faqs, challenges, partners } = d, a = await getActor(), s = e.settings;
  const [taken, criteria, mine] = await Promise.all([
    placesTaken(e), s.judging ? asVisitor((tx) => tx.select().from(rubricCriteria).where(eq(rubricCriteria.eventId, e.id)).orderBy(rubricCriteria.sort)) : [],
    a.profileId ? asActor(a, async (tx) => ({ r: (await tx.select().from(registrations).where(and(eq(registrations.eventId, e.id), eq(registrations.profileId, a.profileId!))))[0], a: (await tx.select().from(applications).where(and(eq(applications.eventId, e.id), eq(applications.profileId, a.profileId!))))[0] })) : null,
  ]);
  const involved = mine?.a ?? mine?.r, action = mainAction(e), left = Math.max(0, e.capacity - taken), over = ["ended", "archived", "cancelled"].includes(e.status);
  const facts: [string, React.ReactNode][] = [
    ["When", <>{dateRange(e.startsAt, e.endsAt)}<span className="block text-[16px] font-normal">Indian Standard Time</span></>],
    ["Where", <><Link className="link" href="/venue">{e.venueName}</Link><span className="block text-[16px] font-normal">{e.venueAddress}</span></>],
    ["Places", <>{e.capacity}{e.status === "open" && s.entry === "rsvp" ? <span className="block text-[16px] font-normal">{left > 0 ? `${left} left` : "Full, with a waitlist"}</span> : null}</>],
    ["Cost", e.depositPaise ? <>Free<span className="block text-[16px] font-normal">{rupees(e.depositPaise)} deposit, refunded after check-in</span></> : "Free"],
  ];
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const ld = { "@context": "https://schema.org", "@type": "Event", name: e.title, description: e.tagline, startDate: e.startsAt.toISOString(), endDate: e.endsAt.toISOString(), url: `${env.SITE_URL}/events/${e.slug}`, image: `${env.SITE_URL}/events/${e.slug}/opengraph-image`,
    eventStatus: `https://schema.org/${e.status === "cancelled" ? "EventCancelled" : "EventScheduled"}`, eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", maximumAttendeeCapacity: e.capacity,
    location: { "@type": "Place", name: e.venueName, address: { "@type": "PostalAddress", streetAddress: e.venueAddress, addressLocality: "Gurugram", addressRegion: "Haryana", addressCountry: "IN" } },
    organizer: { "@type": "Organization", name: "Hacker House Gurgaon", url: env.SITE_URL }, offers: { "@type": "Offer", price: 0, priceCurrency: "INR", url: `${env.SITE_URL}/events/${e.slug}`, availability: `https://schema.org/${action.href && left > 0 ? "InStock" : "SoldOut"}` } };
  return (
    <>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <PageHero title={e.title} intro={e.tagline}>
        <div className="mb-6 flex flex-wrap items-center gap-3"><StatusPlate e={e} /><span className="text-[20px] font-bold text-marigold">{TYPE_LABEL[e.type]}, {dateRange(e.startsAt, e.endsAt)}</span></div>
        <div className="flex flex-wrap items-center gap-4">{involved ? <Link href={`/me/${e.slug}`} className="btn">Open my pass</Link> : <MainAction e={e} />}<ShareButton title={e.title} path={`/events/${e.slug}`} /></div>
        {action.href && e.applyClosesAt && e.status === "open" ? <p className="mt-4 font-bold">Closes {stamp(e.applyClosesAt)}.</p> : null}
        {e.status === "open" && !action.href && e.applyOpensAt && e.applyOpensAt > new Date() ? <p className="mt-4 font-bold">Opens {stamp(e.applyOpensAt)}.</p> : null}
        {involved && e.status === "live" ? <p className="mt-4"><Link className="link" href={`/events/${e.slug}/live`}>The event is on. Open the live page.</Link></p> : null}
      </PageHero>
      <main id="main">
        {e.status === "cancelled" ? <Section tone="ivory" tight><Notice tone="warn">This event is cancelled. Everyone who had a place has been emailed, and every deposit is being refunded.</Notice></Section> : null}
        <Section tone="marigold" tight>
          <dl className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">{facts.map(([k, v]) => <div key={k} className="border-t-[5px] border-ink pt-4"><dt className="font-bold">{k}</dt><dd className="text-[22px] leading-[1.25] font-extrabold">{v}</dd></div>)}</dl>
          {!over ? <div className="mt-9 flex flex-wrap gap-3"><a className="btn btn-white btn-sm" href={`/events/${e.slug}/calendar.ics`}>Add to calendar</a><a className="btn btn-white btn-sm" href={googleCalendar(e)} target="_blank" rel="noopener noreferrer">Google Calendar<span className="sr-only"> (opens in a new tab)</span></a></div> : null}
        </Section>

        <section className="bg-ivory text-ink on-light"><div className="wrap sec grid items-start gap-x-16 gap-y-12 lg:grid-cols-[1.35fr_1fr]"><RichText text={e.pitch} className="max-w-[36em]" />
          <aside className="flex flex-col gap-6 lg:sticky lg:top-6">
            {e.type === "house" ? <CrownPanel as="h2" title="How we choose" bg={C.night} accent={C.aqua}><ul className="flex list-disc flex-col gap-2 pl-5"><li>Two builders read every application. A third steps in when they disagree.</li><li>They see your build and your answers. They do not see your name, email or city.</li><li>They score three things: it works, it was hard, the plan is realistic.</li><li>You get an answer either way.</li></ul></CrownPanel>
              : e.type === "hackathon" ? <CrownPanel as="h2" title="Come solo. Leave with a team." bg={C.vermilion} accent={C.marigold}><p className="mb-4">Teams have up to {s.teamSize} people. The find-a-team board opens to everyone with a place. Messages go through this site, so nobody sees your email or phone.</p></CrownPanel>
                : <CrownPanel as="h2" title={s.demoSlots ? `${s.demoSlots} demo slots. One is yours to ask for.` : "Bring something half-built."} bg={C.peacock} accent={C.marigold}><p>Propose a demo when you RSVP. If it runs, it qualifies. First-time demoers go to the front of the pile.</p></CrownPanel>}
            <p>Everyone here follows the <Link className="link" href="/code-of-conduct">code of conduct</Link>, organisers and partners included.</p>
          </aside></div></section>
        <BandAqua />

        {sessions.length ? <Section tone="ivory"><h2 className="h2 mb-12">{e.type === "house" ? "48 hours, on paper" : "The plan"}</h2><Schedule sessions={sessions.filter((x) => x.highlight || e.type !== "house")} />{e.type === "house" && sessions.some((x) => !x.highlight) ? <details className="mt-4"><summary className="text-[22px] font-extrabold">Show the full hour-by-hour plan</summary><div className="mt-6"><Schedule sessions={sessions} /></div></details> : null}</Section> : null}

        {e.type === "house" ? <div className="overflow-hidden bg-night pt-10"><div className="mx-auto max-w-[760px] pb-5"><Truck /></div></div> : e.type === "hackathon" ? <div className="overflow-hidden bg-orange pt-14"><Skyline /></div> : <div className="bg-night py-10"><div className="mx-auto max-w-[1000px]"><Rally /></div></div>}

        {tracks.length ? <section className="bg-vermilion"><div className="wrap sec"><h2 className="h2 text-center text-white">{tracks.length === 3 ? "All India permit. Three loads." : "Tracks"}</h2><div className="mt-14 grid gap-x-10 gap-y-12 md:grid-cols-3">{tracks.map((t, i) => <article key={t.id} className="flex flex-col items-center gap-4 text-center"><Medallion kind={(["eye", "tools", "drone"] as const)[i % 3]!} /><h3 className="text-[34px] leading-[1.06] text-balance text-white">{t.name}</h3><p className="max-w-[23em]">{t.description}</p></article>)}</div></div></section> : null}

        {challenges.length ? <Section tone="rose"><h2 className="h2 mb-10">Challenges</h2><div className="grid gap-7 md:grid-cols-2">{challenges.map((c) => <article key={c.id} className="card"><h3 className="text-[30px]">{c.title}</h3><RichText text={c.brief} className="mt-3" />{c.prize ? <p className="mt-4 font-extrabold">Prize: {c.prize}</p> : null}</article>)}</div></Section> : null}

        {criteria.length ? <section className="bg-peacock"><div className="wrap sec"><h2 className="h2">{criteria.length === 4 ? "Four" : "The"} things judges score</h2><p className="mt-5 max-w-[36em] text-[22px]">You get the same sheet the judges use. At least {s.judgesPerProject} of them visit your table, and a person confirms every result.</p>
          <ul className="mt-12 grid gap-8 md:grid-cols-2">{criteria.map((c) => <li key={c.id} className="border-t-[5px] border-marigold pt-4"><div className="flex items-baseline justify-between gap-4"><h3 className="text-[34px] text-marigold">{c.name}</h3><strong className="text-[26px]">{c.weight}%</strong></div><p className="text-[20px]">{c.hint}</p></li>)}</ul></div></section> : null}

        {people.length ? <Section tone="rose"><h2 className="h2 mb-10">{e.type === "house" ? "Ustads on board" : "Who is coming"}</h2><ul className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">{people.map((p, i) => { const [b, f] = ([[C.peacock, C.ivory], [C.marigold, C.ink], [C.vermilion, "#fff"], [C.night, C.ivory]] as const)[i % 4]!; return <li key={p.id} className="text-center"><div aria-hidden="true" className="display flex aspect-square items-center justify-center rounded-full border-[7px] border-ink text-[64px]" style={{ background: b, color: f }}>{p.name.slice(0, 1)}</div><p className="display mt-4 text-[28px]">{p.name}</p><p>{p.title}</p><p className="font-bold capitalize">{p.kind}</p><UserLink href={p.link}>Their work</UserLink></li>; })}</ul></Section> : null}

        {partners.length ? <Section tone="ivory" tight><h2 className="h2-s mb-8">Painted with our partners</h2><ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{partners.map((p) => <li key={p.id} className="flex min-h-[110px] items-center justify-center rounded-[14px] border-[5px] border-ink bg-white p-4 text-center font-extrabold">{p.website ? <UserLink href={p.website}><PartnerLogo p={p} /></UserLink> : <PartnerLogo p={p} />}</li>)}</ul></Section> : null}

        {faqs.length ? <section className="bg-night"><div className="wrap sec grid gap-x-[72px] gap-y-11 lg:grid-cols-2"><h2 className="h2">In a pickle? Ask.</h2><Faqs items={faqs} /></div></section> : null}
        <PatternBand a={C.marigold} b={C.aqua} />
        <Section tone="vermilion" className="text-center"><h2 className="h2 text-ivory">{over ? "The next one is on its way" : "Your serve"}</h2><p className="mx-auto mt-6 mb-9 max-w-[28em] text-[22px] font-bold">{over ? "Dates go up here first." : `${e.title}. ${day(e.startsAt)}, ${clock(e.startsAt)}.`}</p>{over && !action.href ? <Link className="btn" href="/events">See every event</Link> : involved ? <Link href={`/me/${e.slug}`} className="btn">Open my pass</Link> : <MainAction e={e} />}</Section>
        <Road />
      </main>
    </>
  );
}
