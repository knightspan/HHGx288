import Link from "@/components/ui/link";
import { EventTabs } from "@/components/admin/event-tabs";
import { Tag } from "@/components/admin/ui";
import { adminEvent } from "@/lib/admin/event";
import { dateRange } from "@/lib/time";
export default async function EventLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { e } = await adminEvent((await params).id), s = e.settings, u = `/admin/events/${e.id}`;
  return <><div className="no-print mb-3 flex flex-wrap items-center gap-3"><h1>{e.title}</h1><Tag s={e.status} /><span>{dateRange(e.startsAt, e.endsAt)}</span><span className="ml-auto flex flex-wrap gap-4 font-bold"><Link className="link py-2" href={`/work/${e.slug}/door`}>Door</Link>{e.status !== "draft" ? <><Link className="link py-2" href={`/events/${e.slug}`}>Public page</Link><Link className="link py-2" href={`/events/${e.slug}/live`}>Live page</Link></> : null}</span></div>
    <EventTabs items={[[u, "Overview"], [`${u}/settings`, "Details"], [`${u}/edit/sessions`, "Programme"], [`${u}/people`, "People"], ...(s.entry === "application" ? [[`${u}/applications`, "Applications"] as const] : []), ...(s.judging ? [[`${u}/judging`, "Judging"] as const] : []), [`${u}/house`, e.type === "house" ? "House" : "On the day"], [`${u}/news`, "News"], [`${u}/money`, "Money"]]} />{children}</>;
}
