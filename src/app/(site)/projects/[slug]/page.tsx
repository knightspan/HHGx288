import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { signedUrl } from "@/adapters/storage";
import { Lotus } from "@/components/art";
import { PageHero, RichText, Section, UserLink } from "@/components/site/chrome";
import { ShareButton } from "@/components/ui/bits";
import { Shot } from "@/components/site/shot";
import { getProject } from "@/lib/queries";
import { videoHost } from "@/lib/video";
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = await getProject((await params).slug); return d ? { title: d.p.title, description: d.p.summary, openGraph: { title: d.p.title, description: d.p.summary } } : {}; }
export default async function Project({ params }: P) {
  const d = await getProject((await params).slug);
  if (!d) notFound();
  const shots = await Promise.all(d.media.map(async (m) => ({ ...m, url: await signedUrl(m.path) })));
  return <><PageHero title={d.p.title} intro={d.p.summary}><div className="flex flex-wrap gap-3"><UserLink href={d.p.demoUrl} className="btn">Open the demo</UserLink><UserLink href={d.p.repoUrl} className="btn btn-white">See the code</UserLink><UserLink href={d.p.videoUrl} className="btn btn-ghost">Watch on {videoHost(d.p.videoUrl ?? "")}</UserLink><ShareButton title={d.p.title} path={`/projects/${d.p.slug}`} /></div></PageHero>
    <main id="main">{d.awards.length ? <Section tone="marigold" tight><ul className="flex flex-col gap-6">{d.awards.map((w) => <li key={w.id} className="flex items-center gap-5"><Lotus className="w-16 flex-none" /><div><h2 className="text-[34px] leading-tight">{w.title}</h2><p>{w.citation}</p></div></li>)}</ul></Section> : null}
      <Section tone="ivory" tight><div className="grid items-start gap-14 lg:grid-cols-[1.6fr_1fr]"><div>{d.p.description ? <RichText text={d.p.description} /> : null}
        {shots.length ? <ul className="mt-10 flex flex-col gap-6">{shots.map((m) => <li key={m.id}><Shot m={m} /></li>)}</ul> : null}</div>
        <dl className="flex flex-col gap-6 text-[20px]">{([["Team", <><strong key="t">{d.team.name}</strong><ul key="m">{d.members.map((m) => <li key={m.name}>{m.handle ? <Link className="link" href={`/builders/${m.handle}`}>{m.name}</Link> : m.name}</li>)}</ul></>], ["Event", <Link key="e" className="link" href={`/events/${d.e.slug}`}>{d.e.title}</Link>], ["Track", d.track], ["Challenge", d.challenge], ["What existed before", d.p.existedBefore], ["What AI tools did", d.p.aiUse]] as [string, React.ReactNode][]).filter(([, v]) => v).map(([k, v]) => <div key={k} className="border-t-[5px] border-ink pt-3"><dt className="font-extrabold">{k}</dt><dd className="whitespace-pre-line">{v}</dd></div>)}</dl></div>
        <p className="mt-12"><Link className="link" href={`/events/${d.e.slug}/projects`}>Every project from {d.e.title}</Link></p></Section></main></>;
}
