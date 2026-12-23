import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { Paddle } from "@/components/art";
import { PageHero, Section } from "@/components/site/chrome";
import { EventCard } from "@/components/site/event-bits";
import { STATUS_LABEL, TYPE_LABEL, type EventStatus, type EventType } from "@/lib/domain/event-state";
import { listEvents } from "@/lib/queries";

export const metadata: Metadata = { title: "Events", description: "Builder meetups, one-day hackathons and the 48-hour hacker house at Two88, Gurgaon." };
const chip = (on: boolean) => `inline-flex min-h-[44px] items-center rounded-full border-[3px] border-ink px-4 font-bold no-underline ${on ? "bg-ink text-ivory" : "bg-white text-ink"}`;

export default async function Events({ searchParams }: { searchParams: Promise<{ type?: string; status?: string }> }) {
  const q = await searchParams, type = q.type && q.type in TYPE_LABEL ? (q.type as EventType) : "", status = q.status && q.status in STATUS_LABEL && q.status !== "draft" ? (q.status as EventStatus) : "";
  const all = (await listEvents()).filter((e) => (!type || e.type === type) && (!status || e.status === status));
  const done = (e: (typeof all)[number]) => ["ended", "archived", "cancelled"].includes(e.status);
  const next = all.filter((e) => !done(e)), past = all.filter(done).reverse();
  const link = (t: string, s: string) => { const p = new URLSearchParams(); if (t) p.set("type", t); if (s) p.set("status", s); return `/events${p.size ? `?${p}` : ""}`; };
  return (
    <>
      <PageHero title="Warm up. Build. Move in." intro="A three-hour meetup, a twelve-hour hackathon, a forty-eight-hour house. Each one is good alone. Together they are a season." />
      <main id="main">
        <Section tone="rose">
          <nav aria-label="Filter events" className="mb-12 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2"><span className="mr-2 font-extrabold">Kind</span><Link className={chip(!type)} aria-current={!type ? "true" : undefined} href={link("", status)}>All</Link>{Object.entries(TYPE_LABEL).map(([k, v]) => <Link key={k} className={chip(type === k)} aria-current={type === k ? "true" : undefined} href={link(k, status)}>{v}</Link>)}</div>
            <div className="flex flex-wrap items-center gap-2"><span className="mr-2 font-extrabold">Status</span><Link className={chip(!status)} aria-current={!status ? "true" : undefined} href={link(type, "")}>Any</Link>{(["announced", "open", "live", "ended"] as const).map((k) => <Link key={k} className={chip(status === k)} aria-current={status === k ? "true" : undefined} href={link(type, k)}>{STATUS_LABEL[k]}</Link>)}</div>
          </nav>
          <h2 className="h2-s mb-8">Coming up</h2>
          {next.length ? <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">{next.map((e) => <EventCard key={e.id} e={e} />)}</div>
            : <div className="card flex flex-wrap items-center gap-6"><Paddle className="w-24" /><div className="flex-1"><p className="text-[22px] font-extrabold">{type || status ? "Nothing matches that filter." : "The next date is not announced yet."}</p><p>{type || status ? <Link className="link" href="/events">Show every event</Link> : "Come back soon. We post dates here before anywhere else."}</p></div></div>}
          {past.length ? <><h2 className="h2-s mt-20 mb-8">Played</h2><div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">{past.map((e) => <EventCard key={e.id} e={e} />)}</div></> : null}
        </Section>
      </main>
    </>
  );
}
