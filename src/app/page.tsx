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
const grid = (min: number) => ({ gridTemplateColumns: `repeat(auto-fit,minmax(min(${min}px,100%),1fr))` });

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
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3 focus:text-ink">Skip to content</a>
      <header id="top" className="relative overflow-hidden bg-night"><NightSky />
        <div className="relative">
          <nav aria-label="Main" className="wrap flex !max-w-[1440px] flex-wrap items-center gap-x-[30px] gap-y-2 pt-5 pb-3">
            <div className="mr-auto flex items-center gap-[18px]"><HHLockup href="#top" /><span aria-hidden="true" className="text-[26px] leading-none font-bold text-marigold">×</span><Two88Logo width="clamp(68px,6.2vw,90px)" sizes="90px" priority /></div>
            {[["seat", "Who gets a seat"], ["hours", "48 hours"], ["loads", "Tracks"], ["stop", "Venue"], ["ask", "FAQ"]].map(([id, t]) => <a key={id} href={`#${id}`} className="py-3 text-[18px] font-bold text-ivory no-underline">{t}</a>)}
          </nav>
          <div className="wrap !max-w-[1440px] pt-[clamp(24px,2.6vw,40px)] text-center">
            <h1 className="text-[clamp(70px,12.3vw,186px)] leading-[.88] tracking-[-.01em] text-ivory" style={{ textShadow: shadow(C.vermilion, 8, C.ink, 4) }}>Ship OK Please</h1>
            <p className="mx-auto mt-[clamp(26px,2.6vw,40px)] max-w-[33em] text-[clamp(21px,1.95vw,28px)] leading-[1.35] font-bold text-balance">Fifty builders from every corner of India. One pickleball club in Gurgaon. Forty-eight hours to serve something real.</p>
            <div className="mt-[26px] flex flex-wrap items-center justify-center gap-4"><Link href={apply.href} className="btn">{apply.label}</Link><HornButton /></div>
            {e ? <p className="mt-5 text-[20px] font-bold text-marigold">{shortRange(e.startsAt, e.endsAt)}, {e.venueName}, Sector&nbsp;45</p> : null}
          </div>
          <div className="mx-auto mt-[clamp(8px,1vw,16px)] max-w-[880px] pb-[22px]"><Truck /></div>
        </div>
      </header>
      <PatternBand />
      <main id="main">
        <section className="on-light bg-marigold text-ink"><div className="wrap sec">
          <p className="display text-[clamp(38px,6vw,90px)] leading-[1.04] text-balance">The best builder in your city has probably never met the best builder in the next one.</p>
          <div className="mt-[clamp(36px,4vw,60px)] grid gap-x-[72px] gap-y-6 text-[22px]" style={grid(380)}><p>We are putting fifty of them in one room for a weekend. The person at the next table will be good enough to change how you work.</p><p>Come with the idea you keep postponing. Leave with a version that strangers have already used.</p></div>
        </div></section>

        <section className="on-light overflow-hidden bg-orange text-ink"><div className="wrap pt-[clamp(72px,8.5vw,128px)]"><h2 className="h2">This skyline was farmland a generation ago. You have a weekend.</h2><p className="mt-7 max-w-[32em] text-[22px] font-bold">Gurgaon has never waited for permission to build. Neither should you.</p></div><Skyline /></section>

        <section className="overflow-hidden bg-peacock"><div className="wrap pt-[clamp(72px,8.5vw,128px)]"><h2 className="h2">One road runs the length of this country. It passes our door.</h2>
          <p className="mt-7 mb-14 max-w-[36em] text-[22px]">National Highway 48 leaves Delhi, crosses Gurgaon and keeps going to Chennai. Not on the route? Kolkata, Guwahati, Kochi, Bhopal, Srinagar: we saved you a seat too.</p>
          <div className="flex flex-wrap items-end gap-4">{CITIES.map(([city, hindi]) => <Milestone key={city} city={city} hindi={hindi} here={city === "Gurgaon"} />)}</div></div><Road /></section>

        <section id="seat" className="on-light bg-rose text-ink"><div className="wrap sec"><h2 className="h2">We read builds, not bios.</h2><p className="mt-[26px] mb-14 max-w-[40em] text-[22px]">No college filter. No follower count. No CV. You need one of these three to be true.</p>
          <div className="grid gap-x-7 gap-y-9" style={grid(320)}>
            <CrownPanel title="You made something strangers use." bg={C.vermilion} accent={C.marigold}><p>An app, a library, a machine, a bot your whole hostel depends on. Show us the thing.</p></CrownPanel>
            <CrownPanel title="You took it apart to see how it works." bg={C.night} accent={C.aqua} delay={.1}><p>Kernels, compilers, drones, a washing machine. Curiosity counts when it leaves evidence.</p></CrownPanel>
            <CrownPanel title="You cannot leave the problem alone." bg={C.peacock} accent={C.marigold} delay={.2}><p>You have rebuilt it three times. You will rebuild it here, faster, with better company.</p></CrownPanel>
          </div>
          <div className="mt-14 flex flex-wrap items-center gap-x-9 gap-y-5"><Link href={apply.href} className="btn btn-red">Show us one thing you built</Link><span className="text-[21px] font-bold">One link, one sentence. Two minutes.</span></div></div></section>
        <PatternBand />

        <section className="overflow-hidden bg-night"><div className="wrap sec"><h2 className="h2 text-center">Dink. Drive. <span className="text-marigold">Deploy.</span></h2><div className="mx-auto mt-5 mb-10 max-w-[1000px]"><Rally /></div>
          <div className="grid gap-x-10 gap-y-7" style={grid(280)}>{([["Dink.", "Start soft. Cut the idea down until it fits in one night.", C.marigold], ["Drive.", "Then hit hard. Put it in front of someone who never asked for it.", C.aqua], ["Deploy.", "A rally counts for nothing. The point is won when it is live.", C.rose]] as const).map(([t, x, c]) => (
            <div key={t} className="pop border-t-[5px] pt-5" style={{ borderColor: c }}><h3 className="mb-2 text-[46px] leading-[1.05]" style={{ color: c }}>{t}</h3><p className="text-[21px]">{x}</p></div>))}</div></div></section>
        <BandAqua />

        <section id="hours" className="on-light bg-ivory text-ink"><div className="wrap sec">
          <div className="flex flex-wrap items-center justify-between gap-x-[60px] gap-y-9"><div className="flex-[1_1_560px]"><h2 className="h2">48 hours is 2,880 minutes. <span className="text-vermilion">That is 288, ten times over.</span></h2></div><div className="pop"><Two88Logo width="clamp(200px,22vw,300px)" /></div></div>
          <div className="mt-14">{days.map((d) => <div key={d.name} className="grid gap-x-12 gap-y-5 border-t-[5px] border-ink pt-8 pb-10" style={grid(300)}><div><h3 className="text-[clamp(44px,5vw,68px)] leading-none text-vermilion">{d.name}</h3>{d.date ? <p className="mt-2.5 font-bold">{d.date}</p> : null}</div>
            <div className="flex flex-col gap-3.5 text-[22px] leading-[1.35]">{d.items.map(([t, x]) => <div key={x} className="flex gap-5"><strong className="flex-[0_0_92px] text-peacock">{t}</strong><span>{x}</span></div>)}</div></div>)}</div></div></section>
        <BandAqua />

        <section id="loads" className="bg-vermilion"><div className="wrap sec"><h2 className="h2 text-center text-white">All India permit. Three loads.</h2>
          <div className="mt-16 grid gap-x-10 gap-y-[52px]" style={grid(300)}>{tracks.map(([t, x], i) => <article key={t} className="flex flex-col items-center gap-[18px] text-center"><div className="pop flex w-full justify-center" style={{ "--d": `${i * .12}s` } as CSSProperties}><Medallion kind={(["eye", "tools", "drone"] as const)[i % 3]!} /></div><h3 className="mt-2 text-[36px] leading-[1.06] text-balance text-white">{t}</h3><p className="max-w-[23em] text-[20px]">{x}</p></article>)}</div></div></section>

        <section id="stop" className="on-light bg-marigold text-ink"><div className="wrap sec grid items-center gap-x-[72px] gap-y-[52px]" style={grid(430)}>
          <div className="flex flex-col items-start gap-7"><Two88Logo width="min(420px,100%)" sizes="420px" /><h2 className="h2" style={{ fontSize: "clamp(40px,4.7vw,68px)" }}>Good. Great. Two88.</h2><p className="text-[22px]">Two88 is a 7,000 square foot pickleball lounge in a Sector 45 basement. Indoor courts, a café, meeting rooms and doors that never close. Stay out of the kitchen on court. Stay in it for the chai.</p><NumberPlate>288, SECTOR 45, GURUGRAM</NumberPlate></div>
          <div className="overflow-hidden rounded-[22px] border-8 border-ink">{([["Courts one and two", "Build floor", C.vermilion, "#fff"], ["Court three", "Open for play", C.peacock, "#fff"], ["Café", "Meals and coffee", C.ivory, C.ink], ["Meeting rooms", "Mentors, one team at a time", C.night, C.ivory]] as const).map(([t, x, b, f]) => <div key={t} className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 px-7 py-[26px]" style={{ background: b, color: f }}><span className="display text-[34px] leading-[1.15]">{t}</span><span className="text-[20px] font-bold">{x}</span></div>)}</div></div></section>

        {upcoming.length ? <section className="bg-peacock"><div className="wrap sec"><h2 className="h2">{e ? `Warm up before ${day(e.startsAt).split(" ")[1]}` : "Next at the venue"}</h2><div className="mt-[52px]">{upcoming.map((x) => <EventRow key={x.id} e={x} />)}</div></div></section> : null}
        <PatternBand />

        <section className="on-light bg-rose text-ink"><div className="wrap sec flex flex-col gap-20">
          <div><h2 className="h2 mb-9" style={{ fontSize: "clamp(40px,4.8vw,70px)" }}>Painted with our partners</h2><div className="grid gap-[18px]" style={grid(260)}>
            <div className="box-border flex h-[124px] items-center justify-center rounded-[14px] border-[5px] border-ink bg-white"><Two88Logo width="168px" sizes="168px" /></div>
            {partners.map((p) => <div key={p.id} className="box-border flex h-[124px] items-center justify-center rounded-[14px] border-[5px] border-ink bg-white p-4 text-center font-bold"><PartnerLogo p={p} /></div>)}
            {dev && !partners.length ? ["Title partner", "Track partner", "Track partner"].map((t, i) => <div key={i} className="box-border flex h-[124px] items-center justify-center rounded-[14px] border-[5px] border-ink bg-white font-bold">{t}</div>) : null}</div></div>
          {mentors.length || dev ? <div><h2 className="h2 mb-9" style={{ fontSize: "clamp(40px,4.8vw,70px)" }}>Ustads on board</h2><div className="grid gap-7" style={grid(220)}>
            {(mentors.length ? mentors : Array.from({ length: 4 }, (_, i) => ({ id: String(i), name: "[Name]", title: "[Role, company]", photoUrl: null }))).map((m, i) => { const [b, f] = ([[C.peacock, C.ivory], [C.marigold, C.ink], [C.vermilion, "#fff"], [C.night, C.ivory]] as const)[i % 4]!;
              return <div key={m.id} className="text-center"><div className="box-border flex aspect-square w-full items-center justify-center rounded-full border-[7px] border-ink bg-cover bg-center font-bold" style={{ background: b, color: f }}>{mentors.length ? <span className="display text-[64px]">{m.name.slice(0, 1)}</span> : "Photo"}</div><p className="display mt-4 text-[28px]">{m.name}</p><p className="mt-0.5">{m.title}</p></div>; })}</div></div> : null}
        </div></section>

        <section id="ask" className="bg-night"><div className="wrap sec grid gap-x-[72px] gap-y-11" style={grid(420)}><h2 className="h2">In a pickle? Ask.</h2><Faqs items={faqs} /></div></section>
        <PatternBand a={C.marigold} b={C.aqua} />

        <section id="apply" className="bg-vermilion text-center text-white"><div className="wrap flex flex-col items-center gap-[34px] pt-[clamp(64px,8vw,112px)] pb-9"><HHMark className="w-[clamp(150px,16vw,220px)]" crownColour={C.night} />
          <h2 className="text-[clamp(58px,11.4vw,170px)] leading-[.92] text-ivory" style={{ textShadow: shadow(C.ink, 9, C.ink, 0) }}>Your serve, India</h2><p className="max-w-[28em] text-[24px] font-bold text-balance">Fifty seats.{closes}</p><Link href={apply.href} className="btn">{apply.label}</Link><div className="mt-9 self-stretch border-t-[5px] border-marigold" /></div></section>
      </main>
      <SiteFooter />
      <Motion /><RollingBall><PickleballSun className="h-full w-full" /></RollingBall>
    </>
  );
}
