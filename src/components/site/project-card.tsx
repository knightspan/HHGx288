import Link from "@/components/ui/link";
import { Lotus } from "../art";
import type { eventProjects } from "@/lib/queries";
export const ProjectCard = ({ p, event }: { p: Awaited<ReturnType<typeof eventProjects>>[number]; event?: boolean }) => (
  <li className="card flex flex-col gap-2">{p.awards.map((w) => <span key={w.id} className="plate plate-sm inline-flex items-center gap-2 self-start !bg-marigold"><Lotus className="w-5" />{w.title}</span>)}
    <h3 className="text-[30px] leading-[1.08]"><Link className="no-underline hover:underline" href={`/projects/${p.slug}`}>{p.title}</Link></h3><p>{p.summary}</p><p className="mt-auto font-bold text-peacock">{[p.team, p.track, event ? p.event : null].filter(Boolean).join(", ")}</p></li>
);
