import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { PageHero, Section } from "@/components/site/chrome";
import { ProjectCard } from "@/components/site/project-card";
import { eventProjects, getEvent } from "@/lib/queries";
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const d = await getEvent((await params).slug); return d ? { title: `Projects: ${d.event.title}`, description: `What teams built at ${d.event.title}.` } : {}; }
export default async function Projects({ params }: P) {
  const d = await getEvent((await params).slug);
  if (!d) notFound();
  const e = d.event, list = await eventProjects(e.id), won = list.filter((p) => p.awards.length), rest = list.filter((p) => !p.awards.length);
  return <><PageHero title={list.length ? "What got built" : "Not on show yet"} intro={list.length ? `${list.length} projects from ${e.title}.${e.resultsPublishedAt ? "" : " Results are being confirmed."}` : ["ended", "archived"].includes(e.status) ? "No projects were submitted at this event." : "Projects go public when the event ends."} />
    <main id="main"><Section tone="rose" tight>{list.length ? <>{won.length ? <><h2 className="h2-s mb-7">Awards</h2><ul className="mb-16 grid gap-6 md:grid-cols-2">{won.map((p) => <ProjectCard key={p.id} p={p} />)}</ul></> : null}<h2 className="h2-s mb-7">{won.length ? "Every other team that shipped" : "Everything that shipped"}</h2><ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{rest.map((p) => <ProjectCard key={p.id} p={p} />)}</ul></> : <Link className="btn" href={`/events/${e.slug}`}>Back to the event</Link>}</Section></main></>;
}
