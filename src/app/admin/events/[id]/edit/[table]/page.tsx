import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { rowAction } from "../../../../actions";
import { Block, Tabs } from "@/components/admin/ui";
import { ActionButton, ActionForm, type Field } from "@/components/ui/form";
import { asActor, asSystem } from "@/db/client";
import { partners, sponsorships, tracks } from "@/db/schema";
import { adminEvent } from "@/lib/admin/event";
import { EVENT_TABLES, MONEY_FIELDS } from "@/lib/admin/tables";
import { toLocalInput } from "@/lib/time";
export const metadata = { title: "Programme" };
export default async function Edit({ params }: { params: Promise<{ id: string; table: string }> }) {
  const { id, table } = await params, { a, e } = await adminEvent(id), t = EVENT_TABLES[table];
  if (!t || (t.types && !t.types.includes(e.type))) notFound();
  const rows = (await asActor(a, (tx) => tx.select().from(t.table as never).where(eq(t.table.eventId, id)).orderBy(asc(t.order)))) as (Record<string, unknown> & { id: string })[];
  const choices = { tracks: (await asSystem((tx) => tx.select({ value: tracks.id, label: tracks.name }).from(tracks).where(eq(tracks.eventId, id)).orderBy(tracks.sort))), partners: await asSystem((tx) => tx.select({ value: partners.id, label: partners.name }).from(partners).innerJoin(sponsorships, and(eq(sponsorships.partnerId, partners.id), eq(sponsorships.eventId, id)))) };
  const fields = (r?: Record<string, unknown>): Field[] => [{ name: "eventId", label: "", type: "hidden", defaultValue: id }, { name: "table", label: "", type: "hidden", defaultValue: table }, ...(r ? [{ name: "id", label: "", type: "hidden" as const, defaultValue: String(r.id) }] : []),
    ...t.fields.map((f): Field => { const v = r?.[f.name], options = typeof f.options === "string" ? [{ value: "", label: "None" }, ...choices[f.options]] : f.options;
      return { ...f, options, ...(f.type === "checkbox" ? { defaultChecked: r ? !!v : f.name === "highlight" } : { defaultValue: v instanceof Date ? toLocalInput(v) : MONEY_FIELDS.includes(f.name) ? Number(v ?? 0) / 100 : v == null ? (f.name === "sort" ? rows.length + 1 : f.type === "datetime-local" && !f.optional ? toLocalInput(e.startsAt) : f.type === "select" ? options?.[0]?.value : "") : String(v) }) }; })];
  const weight = table === "rubric" ? rows.reduce((n, r) => n + Number(r.weight), 0) : 100;
  return <><Tabs label="Programme" here={`/admin/events/${id}/edit/${table}`} items={Object.entries(EVENT_TABLES).filter(([k, x]) => k !== "budget" && (!x.types || x.types.includes(e.type))).map(([k, x]) => [`/admin/events/${id}/edit/${k}`, x.label] as const)} />
    <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]"><Block title={t.label} help={t.help}>{weight !== 100 && rows.length ? <p className="notice notice-warn mb-3">The weights add up to {weight}, not 100.</p> : null}{rows.length ? <ul className="flex flex-col gap-2">{rows.map((r) => { const [x, y] = t.show(r); return <li key={r.id} className="card !py-2"><details><summary className="min-h-[36px]"><strong>{x}</strong><span className="block truncate">{y}</span></summary><div className="mt-3 border-t-2 border-[#d9ccb6] pt-4"><ActionForm action={rowAction} submit="Save" fields={fields(r)} /><div className="mt-3"><ActionButton action={rowAction} values={{ eventId: id, table, id: r.id, delete: "yes" }} className="link min-h-[44px]" confirm={`Delete this ${t.one}?`}>Delete this {t.one}</ActionButton></div></div></details></li>; })}</ul> : <p className="card">Nothing here yet.</p>}</Block>
      <Block title={`Add a ${t.one}`}><div className="card"><ActionForm action={rowAction} submit="Add" clearOnOk fields={fields()} /></div></Block></div></>;
}
