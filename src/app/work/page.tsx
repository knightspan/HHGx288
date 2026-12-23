import { inArray } from "drizzle-orm";
import Link from "@/components/ui/link";
import { redirect } from "next/navigation";
import { asSystem } from "@/db/client";
import { events } from "@/db/schema";
import { hasRole, isAnyStaff } from "@/lib/actor";
import { getActor } from "@/lib/server";
import { dateRange } from "@/lib/time";
export default async function Work() {
  const a = await getActor();
  if (!a.profileId) redirect("/signin?next=/work");
  const ids = [...new Set(a.roles.map((r) => r.eventId))], list = ids.length ? await asSystem((tx) => tx.select().from(events).where(inArray(events.id, ids)).orderBy(events.startsAt)) : [];
  const tools = (id: string) => ([["door", "Door and meals", ["volunteer", "organiser"], "Scan tickets, find names, mark meals. Works without internet."], ["review", "Read applications", ["reviewer"], "Score builds without seeing who sent them."], ["judge", "Judge projects", ["judge"], "Your tables, the rubric and your notes."], ["mentor", "Mentor desk", ["mentor", "organiser"], "Teams, progress reviews and bookings."], ["safety", "Safety reports", ["safety"], "Reports and notes. Only safety contacts can open this."], ["shifts", "Shifts", ["volunteer", "mentor", "judge", "safety", "organiser"], "Pick a shift and read its briefing."]] as const).filter(([, , roles]) => hasRole(a, id, ...roles));
  return <><h1 className="mb-2">Hello, {a.name.split(" ")[0] || "crew"}</h1>{a.mode === "guest" ? <p className="notice notice-warn mb-5">You opened a pass link, which carries no crew tools. <Link className="link" href="/signin?next=/work">Sign in with your email</Link> to use them.</p> : null}{isAnyStaff(a) ? <p className="mb-5"><Link className="link" href="/admin">Go to the admin area</Link></p> : null}
    {list.length ? <div className="flex flex-col gap-8">{list.map((e) => <section key={e.id}><h2>{e.title}</h2><p className="mb-3">{dateRange(e.startsAt, e.endsAt)}</p><ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{tools(e.id).map(([k, t, , x]) => <li key={k} className="card"><Link className="text-[19px] font-extrabold" href={`/work/${e.slug}/${k}`}>{t}</Link><p>{x}</p></li>)}</ul></section>)}</div> : a.mode !== "guest" ? <p className="card">You have no crew role yet. An organiser can add you, or send you a helper link.</p> : null}</>;
}
