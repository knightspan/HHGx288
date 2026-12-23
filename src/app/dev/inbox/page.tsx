import { desc, eq } from "drizzle-orm";
import { renderEmail } from "@/adapters/email";
import { devOnly } from "../guard";
import { asSystem } from "@/db/client";
import { emailLog } from "@/db/schema";
import { stamp } from "@/lib/time";
export default async function Inbox({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  devOnly();
  const { to } = await searchParams, list = await asSystem((tx) => tx.select().from(emailLog).where(to ? eq(emailLog.toEmail, to) : undefined).orderBy(desc(emailLog.createdAt)).limit(40));
  const top = await Promise.all(list.slice(0, 1).map((m) => renderEmail(m)));
  return <><h1 className="mb-4">Inbox</h1>{list.length ? <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.1fr]"><ul className="flex flex-col gap-3">{list.map((m) => <li key={m.id} className="card"><p className="font-extrabold">{m.subject}</p><p>{m.toEmail}, {stamp(m.createdAt)}, {m.status}</p><p className="my-2 text-[15px] whitespace-pre-line">{m.body}</p>{m.actionUrl ? <a className="link break-all" href={m.actionUrl}>{m.actionLabel}</a> : null}</li>)}</ul><div className="card"><h2 className="mb-3">How the newest one looks</h2><iframe title="Email preview" sandbox="" srcDoc={top[0]?.html} className="h-[640px] w-full bg-white" /></div></div> : <p>No emails yet.</p>}</>;
}
