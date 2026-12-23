"use client";
import { useRouter } from "next/navigation";
import { type ReactNode, startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import type { ActionState } from "@/lib/server";

export interface Field {
  name: string; label: ReactNode; type?: "text" | "email" | "tel" | "url" | "textarea" | "select" | "checkbox" | "radio" | "number" | "datetime-local" | "date" | "hidden" | "file";
  /** Why we ask. Shown beside the field. */
  why?: ReactNode; optional?: boolean; options?: { value: string; label: string }[]; maxWords?: number; defaultValue?: string | number | null; defaultChecked?: boolean;
  placeholder?: string; autoComplete?: string; rows?: number; min?: number; max?: number; step?: number; half?: boolean; accept?: string;
}
type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function ActionForm({ action, fields = [], submit = "Save", children, inline, tone = "", clearOnOk, confirm, extra, hideOk, className = "" }: {
  action: Action; fields?: Field[]; submit?: string | null; children?: ReactNode; inline?: boolean; tone?: string; clearOnOk?: boolean; confirm?: string; extra?: ReactNode; hideOk?: boolean; className?: string;
}) {
  const [state, post, busy] = useActionState(action, {} as ActionState);
  const form = useRef<HTMLFormElement>(null), box = useRef<HTMLDivElement>(null), router = useRouter(), uid = useId();
  useEffect(() => {
    if (!state.at) return;
    if (state.ok && state.go) router.push(state.go);
    if (state.ok && clearOnOk) form.current?.reset();
    if (!state.ok) box.current?.focus();
    window.dispatchEvent(new Event("hh:form-result"));
  }, [state, clearOnOk, router]);
  const named = Object.entries(state.errors ?? {}).map(([k, m]) => ({ k, m, href: `#${fields.some((f) => f.name === k) ? uid : "x"}-${k}` }));
  return (
    <form ref={form} action={post} noValidate className={`on-light ${inline ? "flex flex-wrap items-end gap-2" : "flex flex-col gap-5"} ${className}`}
      onSubmit={(e) => {
        /* Same action as without JavaScript, but React does not wipe the fields when something needs fixing. */
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => post(data));
      }}>
      <div ref={box} tabIndex={-1} aria-live="polite" className={state.at && !(state.ok && hideOk) ? "w-full outline-none" : "sr-only"}>
        {state.at && state.message ? (
          <div className={`notice ${state.ok ? "notice-ok" : "notice-bad"}`} role={state.ok ? "status" : "alert"}>
            {state.message}
            {named.length ? <ul className="mt-1 list-disc pl-5 font-normal">{named.map(({ k, m, href }) => <li key={k}><a className="underline" href={href}>{m}</a></li>)}</ul> : null}
          </div>
        ) : null}
      </div>
      {children}
      {fields.length ? <div className={inline ? "contents" : "grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2"}>{fields.map((f) => <FieldView key={f.name} f={f} id={`${uid}-${f.name}`} error={state.errors?.[f.name]} inline={inline} />)}</div> : null}
      {extra}
      {submit ? <div><button type="submit" className={`btn ${tone}`} disabled={busy}>{busy ? "One moment…" : submit}</button></div> : null}
    </form>
  );
}

/** Extra fields inside a form's `extra` slot, for example in a fold-out. Errors for these show in the summary at the top. */
export const FieldGrid = ({ fields }: { fields: Field[] }) => <div className="grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">{fields.map((f) => <FieldView key={f.name} f={f} id={`x-${f.name}`} />)}</div>;

function FieldView({ f, id, error, inline }: { f: Field; id: string; error?: string; inline?: boolean }) {
  const [count, setCount] = useState(String(f.defaultValue ?? "").trim().split(/\s+/).filter(Boolean).length);
  const type = f.type ?? "text";
  if (type === "hidden") return <input type="hidden" name={f.name} defaultValue={f.defaultValue ?? ""} />;
  const described = [f.why ? `${id}-why` : "", error ? `${id}-err` : "", f.maxWords ? `${id}-n` : ""].filter(Boolean).join(" ") || undefined;
  const common = { id, name: f.name, "aria-invalid": error ? true : undefined, "aria-describedby": described, required: !f.optional } as const;
  const err = error ? <p id={`${id}-err`} className="err">{error}</p> : null;
  const why = f.why ? <p id={`${id}-why`} className="why">{f.why}</p> : null;
  const span = inline || f.half ? "" : "sm:col-span-2";
  if (type === "checkbox") return (
    <div className={`field ${span}`}><div className="check"><input type="checkbox" {...common} defaultChecked={f.defaultChecked ?? false} /><div><label htmlFor={id} className="!font-bold">{f.label}</label>{why}</div></div>{err}</div>
  );
  if (type === "radio") return (
    <fieldset className={`field ${span}`} aria-describedby={described}><legend>{f.label}</legend>{why}
      <div id={id} className="mt-1 flex flex-wrap gap-x-6">{f.options?.map((o) => <label key={o.value} className="check !flex !font-normal"><input type="radio" name={f.name} value={o.value} defaultChecked={String(f.defaultValue ?? "") === o.value} />{o.label}</label>)}</div>{err}</fieldset>
  );
  return (
    <div className={`field flex flex-col gap-1.5 ${span}`}>
      <label htmlFor={id}>{f.label}{f.optional && !inline ? <span className="font-normal"> (optional)</span> : null}</label>{why}
      {type === "textarea" ? <textarea {...common} rows={f.rows ?? 4} className="input" defaultValue={f.defaultValue ?? ""} placeholder={f.placeholder} onChange={f.maxWords ? (e) => setCount(e.target.value.trim().split(/\s+/).filter(Boolean).length) : undefined} />
        : type === "select" ? <select {...common} className="input" defaultValue={f.defaultValue ?? ""}>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          : <input {...common} type={type} className="input" defaultValue={type === "file" ? undefined : f.defaultValue ?? ""} placeholder={f.placeholder} autoComplete={f.autoComplete} min={f.min} max={f.max} step={f.step} accept={f.accept} inputMode={type === "tel" ? "tel" : undefined} />}
      {f.maxWords ? <p id={`${id}-n`} className={`text-[15px] ${count > f.maxWords ? "err" : ""}`}>{count} of {f.maxWords} words</p> : null}{err}
    </div>
  );
}

/** One button that runs one action. */
export function ActionButton({ action, values = {}, children, className = "btn", confirm }: { action: Action; values?: Record<string, string>; children: ReactNode; className?: string; confirm?: string }) {
  return (
    <ActionForm action={action} submit={null} inline confirm={confirm} hideOk fields={Object.entries(values).map(([name, defaultValue]) => ({ name, label: name, type: "hidden" as const, defaultValue }))} extra={<SubmitButton className={className}>{children}</SubmitButton>} />
  );
}
function SubmitButton({ children, className }: { children: ReactNode; className: string }) { return <button type="submit" className={className}>{children}</button>; }
