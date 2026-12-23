"use client";
import { useEffect, useRef, useState } from "react";
import { autosaveAction, submitProjectAction } from "@/app/(site)/me/actions";
import { ActionForm, type Field } from "@/components/ui/form";

/** The submission form. Saves as you type; the server's clock, not this device's, decides what is late. */
export function ProjectEditor({ projectId, fields, submitted, closesAt, serverNow }: { projectId: string; fields: Field[]; submitted: boolean; closesAt: string; serverNow: string }) {
  const box = useRef<HTMLDivElement>(null), dirty = useRef<Record<string, string>>({}), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [note, setNote] = useState("Changes save by themselves."), [left, setLeft] = useState("");
  useEffect(() => {
    const el = box.current!, key = `hh-draft-${projectId}`;
    const save = async () => {
      const values = dirty.current; if (!Object.keys(values).length) return;
      dirty.current = {}; setNote("Saving…");
      try {
        const r = await autosaveAction(projectId, values);
        setNote(r.ok ? `Saved at ${new Date(r.at!).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}.` : r.message ?? "Not saved.");
        if (r.ok) localStorage.removeItem(key);
      } catch { dirty.current = { ...values, ...dirty.current }; localStorage.setItem(key, JSON.stringify(dirty.current)); setNote("No connection. Your changes are safe on this device and we will keep trying."); timer.current = setTimeout(save, 8000); }
    };
    const change = (e: Event) => {
      const t = e.target as HTMLInputElement; if (!t.name || t.type === "file" || t.type === "hidden") return;
      dirty.current[t.name] = t.type === "checkbox" ? String(t.checked) : t.value;
      clearTimeout(timer.current); timer.current = setTimeout(save, 1200);
    };
    /* Bring back anything typed while the phone was offline. */
    try { const kept = JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, string>; for (const [k, v] of Object.entries(kept)) { const f = el.querySelector<HTMLInputElement>(`[name="${k}"]`); if (f && f.type !== "checkbox") f.value = v; } if (Object.keys(kept).length) { dirty.current = kept; void save(); } } catch { /* a broken draft is not worth an error */ }
    el.addEventListener("input", change);
    return () => { el.removeEventListener("input", change); clearTimeout(timer.current); };
  }, [projectId]);
  useEffect(() => {
    const skew = new Date(serverNow).getTime() - Date.now(), end = new Date(closesAt).getTime();
    const show = () => { const s = Math.floor((end - Date.now() - skew) / 1000); setLeft(s <= 0 ? "Submissions are closed" : s > 172_800 ? `${Math.floor(s / 86_400)} days left` : `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, "0")} min left`); };
    show(); const t = setInterval(show, 15_000); return () => clearInterval(t);
  }, [closesAt, serverNow]);
  return <div ref={box}><p className="mb-6 flex flex-wrap items-center gap-3"><span className="plate plate-sm">{left}</span><span role="status">{note}</span></p><ActionForm action={submitProjectAction} fields={fields} submit={submitted ? "Save changes" : "Submit project"} /></div>;
}
