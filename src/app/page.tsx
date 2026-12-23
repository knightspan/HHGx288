import Link from "@/components/ui/link";
import type { CSSProperties } from "react";
import { C, CrownPanel, HHLockup, HHMark, Medallion, Milestone, NightSky, NumberPlate, PatternBand, PickleballSun, Rally, Road, Skyline, Truck, Two88Logo, BandAqua } from "@/components/art";
import { HornButton, Motion, RollingBall } from "@/components/art/motion";
import { SiteFooter, Faqs } from "@/components/site/chrome";
import { EventRow } from "@/components/site/event-bits";
import { PartnerLogo } from "@/components/site/partner-logo";
import { mainAction } from "@/lib/domain/event-state";
import { CITIES, HOUSE_FAQS, HOUSE_SCHEDULE, TRACKS } from "@/lib/content";
import { env } from "@/lib/env";
import { homeData } from "@/lib/queries";
import { clock, day, dayKey, shortRange, weekday } from "@/lib/time";

const shadow = (a: string, n: number, b: string, m: number) => [...Array.from({ length: n }, (_, i) => `${i + 1}px ${i + 1}px 0 ${a}`), ...Array.from({ length: m }, (_, i) => `${n + i + 1}px ${n + i + 1}px 0 ${b}`)].join(",");

export default async function Home() {
  const { house, upcoming } = await homeData();
  const e = house?.event, action = e ? mainAction(e) : null, dev = env.APP_ENV === "development";
  const apply = { href: action?.href ?? (e ? `/events/${e.slug}` : "/events"), label: action?.href ? action.label : e ? "See the plan" : "See what is coming" };
  const days = house?.sessions.length
    ? [...Map.groupBy(house.sessions.filter((s) => s.highlight), (s) => dayKey(s.startsAt)).values()].map((l) => ({ name: weekday(l[0]!.startsAt), date: day(l[0]!.startsAt) as string | null, items: l.map((s) => [clock(s.startsAt), s.title] as const) }))
    : HOUSE_SCHEDULE.map((d) => ({ name: d.day as string, date: null, items: d.items.map(([t, x]) => [clock(new Date(`2027-01-01T${t}:00+05:30`)), x] as const) }));
  const tracks = house?.tracks.length ? house.tracks.map((t) => [t.name, t.description] as const) : TRACKS;
  const faqs = house?.faqs.length ? house.faqs : HOUSE_FAQS.map(([question, answer]) => ({ question, answer }));
  const mentors = house?.people ?? [], partners = house?.partners ?? [];
  const closes = e?.applyClosesAt && action?.href ? ` Applications close ${day(e.applyClosesAt)}.` : "";
  const nav = [[upcoming.length ? "#events" : "/events", "Events"], ["#seat", "Seats"], ["#hours", "48 hours"], ["#loads", "Tracks"], ["#stop", "Venue"], ["#ask", "FAQ"]] as const;
  return (
    <div className="home">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3 focus:text-ink">Skip to content</a>
      <header id="top" className="relative overflow-hidden bg-night"><NightSky />
        <div className="relative">
          <nav aria-label="Main" className="wrap flex !max-w-[1440px] flex-wrap items-center gap-x-[30px] pt-3.5 md:pb-1">
            <div className="mr-auto flex items-center gap-[18px]"><HHLockup href="#top" /><span aria-hidden="true" className="text-[26px] leading-none font-bold text-marigold">×</span><Two88Logo width="clamp(68px,6.2vw,90px)" sizes="90px" priority /></div>
            <div className="flex w-full justify-between md:w-auto md:gap-x-[30px]">{nav.map(([href, t]) => <a key={t} href={href} className="py-3 text-[16px] font-bold text-ivory no-underline hover:underline md:text-[18px]">{t}</a>)}</div>
          </nav>
          <div className="wrap !max-w-[1440px] pt-[clamp(12px,1.6vh,20px)] text-center">
            <h1 className="text-[clamp(66px,min(12.3vw,17.5vh),186px)] leading-[.88] tracking-[-.01em] text-ivory" style={{ textShadow: shadow(C.vermilion, 8, C.ink, 4) }}>Ship OK Please</h1>
            <p className="mx-auto mt-[clamp(20px,2.6vh,34px)] max-w-[33em] text-[clamp(19px,1.8vw,26px)] leading-[1.32] font-bold text-balance">Fifty builders from every corner of India. One pickleball club in Gurgaon. Forty-eight hours to serve something real.</p>
            <div className="mt-[clamp(16px,2.2vh,24px)] flex items-center justify-center gap-3 md:gap-4"><Link href={apply.href} className="btn !px-5 !text-[18px] md:!px-8 md:!text-[20px]">{apply.label}</Link><HornButton className="!text-[18px] max-md:!px-4 md:!text-[20px]" /></div>
            {e ? <p className="mx-auto mt-3 w-fit rounded-full bg-night px-4 py-0.5 text-[19px] font-bold text-marigold">{shortRange(e.startsAt, e.endsAt)}, {e.venueName}, Sector&nbsp;45</p> : null}
          </div>
          <div className="mx-auto mt-3 max-w-[clamp(390px,54vh,880px)] pb-3"><Truck serve className="w-[max(100%,420px)]" /></div>
        </div>
      </header>
      <PatternBand />
      <main id="main">
        <section className="on-light overflow-hidden bg-orange text-ink"><div className="wrap relative z-[1] pt-[clamp(32px,3.6vw,52px)]"><h2 className="h2 max-w-[12.4em]">This skyline was farmland a generation ago. You have a weekend.</h2><p className="mt-3 max-w-[34em] text-[20px] font-bold">Gurgaon has never waited for permission to build. Neither should you.</p></div><Skyline className="mt-2 w-[max(100%,660px)]" /></section>

        {upcoming.length ? <section id="events" className="bg-peacock"><div className="wrap sec"><h2 className="h2">Pick your game.</h2><div className="mt-6">{upcoming.map((x) => <EventRow key={x.id} e={x} />)}</div></div></section> : null}

        <section className="on-light bg-marigold text-ink"><div className="wrap sec grid items-center gap-x-14 gap-y-5 lg:grid-cols-[1.25fr_1fr]">
          <p className="display text-[clamp(29px,3.4vw,50px)] leading-[1.06] text-balance">The best builder in your city has probably never met the best builder in the next one.</p>
          <div className="grid gap-3 text-[19px]"><p>We are putting fifty of them in one room for a weekend. The person at the next table will be good enough to change how you work.</p><p>Come with the idea you keep postponing. Leave with a version that strangers have already used.</p></div>
        </div></section>

        <section className="overflow-hidden bg-peacock"><div className="wrap pt-[clamp(38px,4.2vw,62px)]"><div className="grid items-end gap-x-14 gap-y-3 lg:grid-cols-[1.25fr_1fr]"><h2 className="h2">One road runs the length of this country. It passes our door.</h2>
          <p className="text-[19px]">National Highway 48 leaves Delhi, crosses Gurgaon and keeps going to Chennai. Not on the route? Kolkata, Guwahati, Kochi, Bhopal, Srinagar: we saved you a seat too.</p></div>
          <div className="swipe mt-7 flex items-end gap-3 md:gap-4" tabIndex={0} role="group" aria-label="Cities on National Highway 48">{CITIES.map(([city, hindi]) => <Milestone key={city} city={city} hindi={hindi} here={city === "Gurgaon"} />)}</div></div><Road /></section>

        <section id="seat" className="on-light bg-rose text-ink"><div className="wrap sec"><h2 className="h2">We read builds, not bios.</h2><p className="mt-3 mb-7 max-w-[40em] text-[20px]">No college filter. No follower count. No CV. You need one of these three to be true.</p>
          <div className="swipe swipe-wide gap-x-5 md:grid md:grid-cols-3" tabIndex={0} role="group" aria-label="Three ways to earn a seat">
            <CrownPanel compact title="You made something strangers use." bg={C.vermilion} accent={C.marigold}><p>An app, a library, a machine, a bot your whole hostel depends on. Show us the thing.</p></CrownPanel>
            <CrownPanel compact title="You took it apart to see how it works." bg={C.night} accent={C.aqua} delay={.1}><p>Kernels, compilers, drones, a washing machine. Curiosity counts when it leaves evidence.</p></CrownPanel>
            <CrownPanel compact title="You cannot leave the problem alone." bg={C.peacock} accent={C.marigold} delay={.2}><p>You have rebuilt it three times. You will rebuild it here, faster, with better company.</p></CrownPanel>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2.5"><Link href={apply.href} className="btn btn-red">Show us one thing you built</Link><span className="text-[19px] font-bold">One link, one sentence. Two minutes.</span></div></div></section>
        <PatternBand />

        <section className="overflow-hidden bg-night"><div className="wrap sec"><h2 className="h2 text-center">Dink. Drive. <span className="text-marigold">Deploy.</span></h2>
          <p className="display mt-3 text-center text-[clamp(23px,2.3vw,33px)] leading-[1.15] text-balance text-rose">It is kind of a big dill.</p>
          <div className="mx-auto mt-3 mb-6 max-w-[700px]"><Rally /></div>
          <div className="grid gap-x-10 gap-y-4 md:grid-cols-3">{([["Dink.", "Start soft. Slice the idea until it fits in one night.", C.marigold], ["Drive.", "Then hit hard. Serve it to someone who never asked for it.", C.aqua], ["Deploy.", "A rally counts for nothing. The point is won when it is live.", C.rose]] as const).map(([t, x, c]) => (
            <div key={t} className="pop border-t-[5px] pt-3" style={{ borderColor: c }}><h3 className="mb-1 text-[34px] leading-[1.05]" style={{ color: c }}>{t}</h3><p className="text-[19px] leading-[1.4]">{x}</p></div>))}</div>
          <p className="mx-auto mt-6 max-w-[40em] text-center text-[19px] font-bold text-balance">Every doubles game opens at 0, 0, 2. So do we: zero slides, zero excuses, two days.</p></div></section>
        <BandAqua />

        <section id="hours" className="on-light bg-ivory text-ink"><div className="wrap sec">
          <div className="flex items-center justify-between gap-x-10"><h2 className="h2 max-w-[15em]">48 hours is 2,880 minutes. <span className="text-vermilion">That is 288, ten times over.</span></h2><div className="pop hidden flex-none md:block"><Two88Logo width="clamp(150px,15vw,210px)" sizes="210px" /></div></div>
          <div className="mt-7 grid gap-x-9 gap-y-5 lg:grid-cols-3">{days.map((d) => <div key={d.name} className="border-t-[5px] border-ink pt-4"><div className="mb-3 flex items-baseline gap-3.5"><h3 className="text-[clamp(32px,3.2vw,44px)] leading-none text-vermilion">{d.name}</h3>{d.date ? <p className="font-bold">{d.date}</p> : null}</div>
            <div className="flex flex-col gap-2 text-[19px] leading-[1.32]">{d.items.map(([t, x]) => <div key={x} className="flex gap-4"><strong className="flex-[0_0_76px] text-peacock">{t}</strong><span>{x}</span></div>)}</div></div>)}</div></div></section>

        <section id="loads" className="bg-vermilion"><div className="wrap sec"><h2 className="h2 text-center text-white">All India permit. Three loads.</h2>
          <div className="mt-7 grid gap-x-10 gap-y-5 md:grid-cols-3">{tracks.map(([t, x], i) => <article key={t} className="flex items-center gap-5 max-[359px]:gap-3.5 md:flex-col md:gap-3 md:text-center"><div className="pop flex-none" style={{ "--d": `${i * .12}s` } as CSSProperties}><Medallion kind={(["eye", "tools", "drone"] as const)[i % 3]!} className="block w-[104px] max-[359px]:w-[84px] md:w-[clamp(140px,13vw,180px)]" /></div>
            <div><h3 className="text-[clamp(25px,2.4vw,32px)] leading-[1.06] text-balance text-white">{t}</h3><p className="mt-1.5 max-w-[23em] text-[18px] leading-[1.4]">{x}</p></div></article>)}</div></div></section>

        <section id="stop" className="on-light bg-marigold text-ink"><div className="wrap sec grid items-center gap-x-14 gap-y-7 lg:grid-cols-2">
          <div className="flex flex-col items-start gap-4"><div className="flex flex-wrap items-center gap-x-6 gap-y-3"><Two88Logo width="clamp(120px,13vw,180px)" sizes="180px" /><h2 className="h2">Good. Great. Two88.</h2></div><p className="text-[19px]">Two88 is a 7,000 square foot pickleball lounge in a Sector 45 basement. Indoor courts, a café, meeting rooms and doors that never close. Stay out of the kitchen on court. Stay in it for the chai.</p><NumberPlate>288, SECTOR 45, GURUGRAM</NumberPlate></div>
          <div className="overflow-hidden rounded-[18px] border-[7px] border-ink">{([["Courts one and two", "Build floor", C.vermilion, "#fff"], ["Court three", "Open for play", C.peacock, "#fff"], ["Café", "Meals and coffee", C.ivory, C.ink], ["Meeting rooms", "Mentors, one team at a time", C.night, C.ivory]] as const).map(([t, x, b, f]) => <div key={t} className="flex flex-wrap items-baseline justify-between gap-x-5 px-5 py-3.5" style={{ background: b, color: f }}><span className="display text-[27px] leading-[1.15]">{t}</span><span className="text-[18px] font-bold">{x}</span></div>)}</div></div></section>
        <PatternBand />

        <section className="on-light bg-rose text-ink"><div className="wrap sec flex flex-col gap-9">
          <div><h2 className="h2 mb-5">Painted with our partners</h2><div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            <div className="box-border flex h-[92px] items-center justify-center rounded-[14px] border-[5px] border-ink bg-white"><Two88Logo width="132px" sizes="132px" /></div>
            {partners.map((p) => <div key={p.id} className="box-border flex h-[92px] items-center justify-center rounded-[14px] border-[5px] border-ink bg-white p-3 text-center font-bold"><PartnerLogo p={p} /></div>)}
            {dev && !partners.length ? ["Title partner", "Track partner", "Track partner"].map((t, i) => <div key={i} className="box-border flex h-[92px] items-center justify-center rounded-[14px] border-[5px] border-ink bg-white font-bold">{t}</div>) : null}</div></div>
          {mentors.length || dev ? <div><h2 className="h2 mb-5">Ustads on board</h2><div className="grid grid-cols-2 gap-5 md:grid-cols-4">
            {(mentors.length ? mentors : Array.from({ length: 4 }, (_, i) => ({ id: String(i), name: "[Name]", title: "[Role, company]", photoUrl: null }))).map((m, i) => { const [b, f] = ([[C.peacock, C.ivory], [C.marigold, C.ink], [C.vermilion, "#fff"], [C.night, C.ivory]] as const)[i % 4]!;
              return <div key={m.id} className="text-center"><div className="mx-auto box-border flex aspect-square w-[min(100%,150px)] items-center justify-center rounded-full border-[6px] border-ink font-bold" style={{ background: b, color: f }}>{mentors.length ? <span className="display text-[52px]">{m.name.slice(0, 1)}</span> : "Photo"}</div><p className="display mt-2.5 text-[24px] leading-tight">{m.name}</p><p className="text-[17px]">{m.title}</p></div>; })}</div></div> : null}
        </div></section>

        <section id="ask" className="bg-night"><div className="wrap sec grid gap-x-14 gap-y-5 lg:grid-cols-[1fr_1.35fr]"><h2 className="h2">In a pickle? Ask.</h2><Faqs items={faqs} /></div></section>
        <PatternBand a={C.marigold} b={C.aqua} />

        <section id="apply" className="bg-vermilion text-center text-white"><div className="wrap flex flex-col items-center gap-5 pt-[clamp(32px,3.6vw,52px)]"><HHMark className="w-[clamp(92px,8vw,116px)]" crownColour={C.night} />
          <h2 className="text-[clamp(50px,8.4vw,124px)] leading-[.92] text-ivory" style={{ textShadow: shadow(C.ink, 7, C.ink, 0) }}>Your serve, India</h2><p className="max-w-[28em] text-[21px] font-bold text-balance">Fifty seats.{closes}</p><Link href={apply.href} className="btn">{apply.label}</Link><div className="mt-5 self-stretch border-t-[5px] border-marigold" /></div></section>
      </main>
      <SiteFooter />
      <Motion /><RollingBall serve><PickleballSun className="h-full w-full" /></RollingBall>
    </div>
  );
}
