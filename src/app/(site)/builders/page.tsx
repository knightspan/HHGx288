import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { PageHero, Section } from "@/components/site/chrome";
import { listBuilders } from "@/lib/queries";
export const metadata: Metadata = { title: "Builders", description: "People who came, built something and chose to be found." };
export default async function Builders({ searchParams }: { searchParams: Promise<{ skill?: string }> }) {
  const { skill } = await searchParams, all = await listBuilders(), skills = [...new Set(all.flatMap((b) => b.skills))].sort(), list = skill ? all.filter((b) => b.skills.includes(skill)) : all;
  return <><PageHero title="Find a builder" intro="People who came, built something and chose to be found. Nobody is listed unless they turned it on." /><main id="main"><Section tone="rose" tight>
    {skills.length ? <nav aria-label="Filter by skill" className="mb-9 flex flex-wrap gap-2"><Link href="/builders" aria-current={!skill ? "true" : undefined} className={`inline-flex min-h-[44px] items-center rounded-full border-[3px] border-ink px-4 font-bold no-underline ${!skill ? "bg-ink text-ivory" : "bg-white"}`}>Everyone</Link>{skills.map((s) => <Link key={s} href={`/builders?skill=${encodeURIComponent(s)}`} aria-current={s === skill ? "true" : undefined} className={`inline-flex min-h-[44px] items-center rounded-full border-[3px] border-ink px-4 font-bold no-underline ${s === skill ? "bg-ink text-ivory" : "bg-white"}`}>{s}</Link>)}</nav> : null}
    {list.length ? <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{list.map((b) => <li key={b.id} className="card flex flex-col gap-2"><h2 className="text-[28px] leading-tight"><Link className="no-underline hover:underline" href={`/builders/${b.handle}`}>{b.name}</Link></h2>{b.city ? <p className="font-bold text-peacock">{b.city}</p> : null}{b.bio ? <p>{b.bio}</p> : null}{b.skills.length ? <p className="mt-auto text-[16px] font-bold">{b.skills.join(", ")}</p> : null}</li>)}</ul>
      : <div className="card"><p className="text-[22px] font-extrabold">{skill ? "Nobody lists that skill yet." : "Nobody is listed yet."}</p><p>Come to an event, then turn your page on under <Link className="link" href="/me">My pass</Link>.</p></div>}</Section></main></>;
}
