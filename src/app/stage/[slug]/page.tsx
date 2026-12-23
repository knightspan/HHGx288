import { and, asc, eq, isNotNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { Stage } from "@/components/crew/stage";
import { asSystem } from "@/db/client";
import { demoProposals, profiles, projects, teams } from "@/db/schema";
import { crewPage } from "@/lib/crew";
export const metadata: Metadata = { title: "Demo mode", robots: { index: false } };
/** Hackathons and houses show the confirmed finalists. Meetups show the picked demo slots. */
export default async function StagePage({ params }: { params: Promise<{ slug: string }> }) {
  const { e } = await crewPage((await params).slug, []), items = await asSystem(async (tx) => e.settings.judging
    ? (await tx.select({ p: projects, team: teams.name }).from(projects).innerJoin(teams, eq(teams.id, projects.teamId)).where(and(eq(projects.eventId, e.id), eq(projects.isFinalist, true))).orderBy(asc(projects.demoOrder))).map(({ p, team }) => ({ id: p.id, title: p.title, team, line: p.summary, url: p.demoUrl ?? "" }))
    : (await tx.select({ d: demoProposals, name: profiles.name }).from(demoProposals).innerJoin(profiles, eq(profiles.id, demoProposals.profileId)).where(and(eq(demoProposals.eventId, e.id), isNotNull(demoProposals.slot))).orderBy(asc(demoProposals.slot))).map(({ d, name }) => ({ id: d.id, title: d.title, team: name, line: "", url: d.link ?? "" })));
  return <main id="main">{items.length ? <Stage items={items} minutes={e.settings.demoMinutes} event={e.title} /> : <div className="grid min-h-screen place-items-center bg-night p-6 text-center text-ivory"><div><h1 className="display mb-4 text-[48px]">No demos in order yet</h1><p className="mb-6">{e.settings.judging ? "Put the finalists in order on the Judging tab first." : "Pick the demo slots on the People tab first."}</p><Link className="btn" href={`/admin/events/${e.id}/${e.settings.judging ? "judging" : "people"}`}>Go there</Link></div></div>}</main>;
}
