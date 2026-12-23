import { and, desc, eq, exists, ilike, isNull, or, sql } from "drizzle-orm";
import Link from "@/components/ui/link";
import { Table } from "@/components/admin/ui";
import { asSystem } from "@/db/client";
import { applications, events, profiles, registrations } from "@/db/schema";
import { isAdmin, isStaff } from "@/lib/actor";
import { requireStaffPage, uuid } from "@/lib/server";
import { day } from "@/lib/time";
/** Admins search everybody. Organisers see people with a place, or a decided application, at the events they run. */
export const metadata = { title: "People" };
export default async function People({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const a = await requireStaffPage(null), sp = await searchParams, q = (sp.q ?? "").trim().slice(0, 60), like = `%${q.replace(/[%_\\]/g, "\\$&")}%`, only = sp.event && uuid.safeParse(sp.event).success ? sp.event : null, kind = sp.kind ?? "";
  const { list, evs } = await asSystem(async (tx) => {
    const evs = (await tx.select({ id: events.id, title: events.title }).from(events).orderBy(desc(events.startsAt))).filter((e) => isStaff(a, e.id)), scope = only && evs.some((e) => e.id === only) ? [only] : isAdmin(a) ? null : evs.map((e) => e.id);
    const within = scope ? (scope.length ? or(exists(tx.select({ x: sql`1` }).from(registrations).where(and(eq(registrations.profileId, profiles.id), sql`${registrations.eventId} in ${scope}`))), exists(tx.select({ x: sql`1` }).from(applications).where(and(eq(applications.profileId, profiles.id), sql`${applications.eventId} in ${scope}`, sql`${applications.status} not in ('draft','submitted','in_review')`)))) : sql`false`) : undefined;
    const came = sql<number>`(select count(*)::int from registrations r where r.profile_id = ${profiles.id} and r.status = 'checked_in')`;
    return { evs, list: await tx.select({ id: profiles.id, name: profiles.name, email: profiles.email, phone: profiles.phone, city: profiles.city, no: profiles.noShowCount, news: profiles.marketingOptIn, since: profiles.createdAt, came }).from(profiles).where(and(isNull(profiles.deletedAt), isNull(profiles.mergedInto), within, q ? or(ilike(profiles.name, like), ilike(profiles.email, like), ilike(profiles.phone, like), ilike(profiles.city, like), ilike(profiles.handle, like)) : undefined, kind === "missed" ? sql`${profiles.noShowCount} > 0` : kind === "news" ? eq(profiles.marketingOptIn, true) : kind === "again" ? sql`${came} > 1` : undefined)).orderBy(desc(profiles.createdAt)).limit(200) };
  });
  return <><h1 className="mb-4">People</h1><form className="mb-4 flex flex-wrap items-end gap-3"><label className="font-bold">Search<input className="input block" name="q" type="search" defaultValue={q} placeholder="Name, email, phone, city" /></label><label className="font-bold">Event<select className="input block" name="event" defaultValue={only ?? ""}><option value="">Any</option>{evs.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label><label className="font-bold">Only<select className="input block" name="kind" defaultValue={kind}><option value="">Everybody</option><option value="again">Came more than once</option><option value="missed">Missed an event</option><option value="news">Wants event news</option></select></label><button className="btn">Show</button><span className="pb-2">{list.length === 200 ? "First 200" : list.length} people</span></form>
    <Table caption="People" head={["Name", "Contact", "City", "Came", "Missed", "Event news", "Since"]} empty={list.length ? undefined : "Nobody matches. Try fewer letters."}>{list.map((p) => <tr key={p.id}><td><Link className="link" href={`/admin/people/${p.id}`}>{p.name || "No name yet"}</Link></td><td>{p.email}<br />{p.phone}</td><td>{p.city}</td><td>{p.came}</td><td>{p.no}</td><td>{p.news ? "Yes" : "No"}</td><td className="whitespace-nowrap">{day(p.since)}</td></tr>)}</Table></>;
}
