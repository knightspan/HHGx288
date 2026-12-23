import Link from "@/components/ui/link";
import { NumberPlate } from "../art";
import { mainAction, STATUS_LABEL, TYPE_LABEL } from "@/lib/domain/event-state";
import type { PublicEvent } from "@/lib/queries";
import { clock, day, dayKey, shortRange, weekday } from "@/lib/time";

export const StatusPlate = ({ e }: { e: Pick<PublicEvent, "status"> }) => <span className="plate plate-sm" style={{ background: { open: "#FFB81F", live: "#3FBDB4", cancelled: "#FFD2C4" }[e.status as string] ?? "#fff" }}>{STATUS_LABEL[e.status]}</span>;

/** One line for each event on the homepage: when, what and the button that gets you in. */
export function EventRow({ e }: { e: PublicEvent }) {
  const a = mainAction(e), name = e.type === "house" ? "Hacker House" : e.title;
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-t-[5px] border-marigold py-4 lg:grid-cols-[210px_1.3fr_1fr_190px] lg:gap-x-8">
      <div className="pop max-lg:[&_.plate]:px-3 max-lg:[&_.plate]:text-[19px]"><NumberPlate>{shortRange(e.startsAt, e.endsAt).replace(/ \d{4}$/, "").toUpperCase()}</NumberPlate></div>
      <h3 className="col-span-2 row-start-2 text-[clamp(30px,2.6vw,37px)] leading-[1.05] text-marigold lg:col-span-1 lg:row-start-auto"><Link href={`/events/${e.slug}`} className="no-underline hover:underline">{name}</Link></h3>
      <p className="col-span-2 row-start-3 text-[19px] leading-[1.35] text-pretty lg:col-span-1 lg:row-start-auto">{e.tagline}</p>
      <Link href={a.href ?? `/events/${e.slug}`} className="btn btn-sm col-start-2 row-start-1 whitespace-nowrap max-[359px]:col-start-1 max-[359px]:row-start-4 max-[359px]:justify-self-start lg:col-start-auto lg:row-start-auto">{a.href ? a.label : "See the plan"}<span className="sr-only">: {name}</span></Link>
    </div>
  );
}
export function EventCard({ e }: { e: PublicEvent }) {
  return (
    <article className="card pop flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2"><span className="font-extrabold">{TYPE_LABEL[e.type]}</span><StatusPlate e={e} /></div>
      <h3 className="text-[34px] leading-[1.05]"><Link href={`/events/${e.slug}`} className="no-underline hover:underline">{e.title}</Link></h3>
      <p className="font-extrabold text-peacock">{shortRange(e.startsAt, e.endsAt)}, {clock(e.startsAt)}</p><p>{e.tagline}</p>
      <Link href={`/events/${e.slug}`} className="link mt-auto pt-2">See the plan<span className="sr-only"> for {e.title}</span></Link>
    </article>
  );
}
export function MainAction({ e, className = "" }: { e: PublicEvent; className?: string }) {
  const a = mainAction(e);
  return a.href ? <Link href={a.href} className={`btn ${className}`}>{a.label}</Link> : <span className={`btn btn-off ${className}`}>{a.label}</span>;
}
type S = { id?: string; title: string; description?: string; startsAt: Date; endsAt?: Date | null; room?: string | null; speaker?: string | null };
/** Day by day, in Indian time. The first column is the painted day name from the homepage. */
export function Schedule({ sessions, now }: { sessions: S[]; now?: Date }) {
  const days = Map.groupBy(sessions, (s) => dayKey(s.startsAt));
  return <div>{[...days].map(([k, list]) => (
    <div key={k} className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-x-12 gap-y-5 border-t-[5px] border-ink pt-8 pb-10">
      <div><h3 className="text-[clamp(44px,5vw,68px)] leading-none text-vermilion">{weekday(list[0]!.startsAt)}</h3><p className="mt-2.5 font-bold">{day(list[0]!.startsAt)}</p></div>
      <div className="flex flex-col gap-3.5 text-[22px] leading-[1.35]">{list.map((s, i) => {
        const on = now && now >= s.startsAt && now < (s.endsAt ?? list[i + 1]?.startsAt ?? new Date(s.startsAt.getTime() + 3_600_000));
        return <div key={s.id ?? s.title} className={`flex gap-5 ${on ? "-mx-3 rounded-xl bg-marigold px-3 py-2" : ""}`}><strong className="flex-[0_0_92px] text-peacock">{clock(s.startsAt)}</strong>
          <span>{s.title}{on ? <strong className="text-[16px]"> (now)</strong> : null}{s.speaker ? <span className="block text-[18px] font-bold">{s.speaker}</span> : null}{s.description ? <span className="block text-[18px]">{s.description}</span> : null}{s.room ? <span className="block text-[16px] font-bold text-[#3f4160]">{s.room}</span> : null}</span></div>;
      })}</div>
    </div>))}</div>;
}
