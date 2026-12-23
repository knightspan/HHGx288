"use client";
import { type ReactNode, useRef, useState } from "react";
import { ActionForm, type Field } from "@/components/ui/form";
import type { ActionState } from "@/lib/server";
/** A table with tick boxes and one action for the ticked rows. */
export function Bulk({ action, children, fields, submit, confirm, noun, total }: { action: (p: ActionState, f: FormData) => Promise<ActionState>; children: ReactNode; fields: Field[]; submit: string; confirm?: string; noun: string; total: number }) {
  const box = useRef<HTMLDivElement>(null), [n, setN] = useState(0);
  const boxes = () => [...(box.current?.querySelectorAll<HTMLInputElement>('input[name="ids"]') ?? [])], count = () => setN(boxes().filter((b) => b.checked).length);
  return <div ref={box} onChange={count}><ActionForm action={action} fields={[]} submit={null} confirm={confirm} extra={<div className="sticky bottom-0 z-[8] flex flex-wrap items-end gap-3 rounded-t-xl border-2 border-ink bg-white p-3"><button type="button" className="btn btn-white" onClick={() => { const on = n < boxes().length; boxes().forEach((b) => { b.checked = on; }); count(); }}>{n < total ? "Tick all" : "Untick all"}</button><strong role="status" className="pb-2">{n} {noun} ticked</strong>{fields.map((f) => f.type === "hidden" ? <input key={f.name} type="hidden" name={f.name} defaultValue={f.defaultValue ?? ""} /> : <label key={f.name} className="font-bold">{f.label}<select name={f.name} className="input" defaultValue="">{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>)}<button type="submit" className="btn" disabled={!n}>{submit}</button></div>}>{children}</ActionForm></div>;
}
export const Pick = ({ id, label }: { id: string; label: string }) => <label className="flex min-h-[44px] min-w-[44px] items-center justify-center"><input type="checkbox" name="ids" value={id} className="h-6 w-6 accent-[#00656B]" /><span className="sr-only">{label}</span></label>;
