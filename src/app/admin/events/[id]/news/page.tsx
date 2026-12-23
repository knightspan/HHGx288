import { desc, eq } from "drizzle-orm";
import Link from "@/components/ui/link";
import { announceAction } from "../../../actions";
import { Block } from "@/components/admin/ui";
import { ActionForm } from "@/components/ui/form";
import { asActor } from "@/db/client";
import { announcements, feedback } from "@/db/schema";
import { adminEvent } from "@/lib/admin/event";
import { stamp } from "@/lib/time";
const WHO: Record<string, string> = { everyone: "Everyone", checked_in: "People inside now", confirmed: "People with a place", waitlisted: "The waitlist", crew: "Crew only" };
export const metadata = { title: "News" };
export default async function News({ params }: { params: Promise<{ id: string }> }) {
  const { a, e } = await adminEvent((await params).id), { list, words } = await asActor(a, async (tx) => ({ list: await tx.select().from(announcements).where(eq(announcements.eventId, e.id)).orderBy(desc(announcements.createdAt)), words: await tx.select().from(feedback).where(eq(feedback.eventId, e.id)).orderBy(desc(feedback.createdAt)) }));
  const avg = words.length ? words.reduce((n, w) => n + w.score, 0) / words.length : 0;
  return <><div className="grid items-start gap-6 lg:grid-cols-2"><Block title="Post an announcement" help="It appears on the live page within half a minute. Email it only when people must act on it."><div className="card"><ActionForm action={announceAction} submit="Post" clearOnOk confirm="Post this now?" fields={[{ name: "eventId", label: "", type: "hidden", defaultValue: e.id }, { name: "title", label: "Title" }, { name: "body", label: "Message", type: "textarea" }, { name: "audience", label: "Who sees it", type: "select", defaultValue: "everyone", options: Object.entries(WHO).map(([value, label]) => ({ value, label })) }, { name: "byEmail", label: "Send it by email too", type: "checkbox", optional: true }]} /></div></Block>
    <Block title="Posted">{list.length ? <ul className="flex flex-col gap-3">{list.map((n) => <li key={n.id} className="card"><h3>{n.title}</h3><p className="text-[14px]">{stamp(n.createdAt)}, {WHO[n.audience]?.toLowerCase()}{n.byEmail ? ", emailed" : ""}</p><p className="mt-1 whitespace-pre-line">{n.body}</p></li>)}</ul> : <p className="card">Nothing posted yet.</p>}</Block></div>
    <Block title="Feedback" help="The three questions go out by email after the event ends.">{words.length ? <><p className="mb-3 text-[20px]"><strong>{avg.toFixed(1)} of 10</strong> from {words.length} {words.length === 1 ? "person" : "people"}.</p><ul className="grid gap-3 lg:grid-cols-2">{words.map((w) => <li key={w.id} className="card"><strong>{w.score} of 10</strong>{w.best ? <p><strong>Best: </strong>{w.best}</p> : null}{w.fix ? <p><strong>Fix: </strong>{w.fix}</p> : null}{w.met ? <p><strong>Met: </strong>{w.met}</p> : null}</li>)}</ul></> : <p className="card">No answers yet.</p>}</Block>
    <p><Link className="link" href={`/admin/email?event=${e.id}`}>Emails for this event</Link></p></>;
}
