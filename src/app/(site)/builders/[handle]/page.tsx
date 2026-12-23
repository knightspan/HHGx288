import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHero, Section, UserLink } from "@/components/site/chrome";
import { ProjectCard } from "@/components/site/project-card";
import { builderProjects, listBuilders } from "@/lib/queries";
type P = { params: Promise<{ handle: string }> };
const find = async (h: string) => (await listBuilders()).find((b) => b.handle === h);
export async function generateMetadata({ params }: P): Promise<Metadata> { const b = await find((await params).handle); return b ? { title: b.name, description: b.bio ?? undefined } : {}; }
export default async function BuilderPage({ params }: P) {
  const b = await find((await params).handle);
  if (!b) notFound();
  const built = await builderProjects(b.id);
  return <><PageHero title={b.name} intro={b.bio ?? undefined}><p className="mb-4 text-[20px] font-bold text-marigold">{[b.city, ...b.skills].filter(Boolean).join(", ")}</p><UserLink href={b.link} className="btn">See their work</UserLink></PageHero><main id="main"><Section tone="rose" tight><h2 className="h2-s mb-7">Built here</h2>{built.length ? <ul className="grid gap-6 md:grid-cols-2">{built.map((p) => <ProjectCard key={p.id} p={p} event />)}</ul> : <p className="card">Nothing public yet. The first one is always the hardest.</p>}</Section></main></>;
}
