"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DoorData, DoorPerson, Scan, ScanResult } from "@/lib/services/checkin";

type Verdict = { tone: "go" | "wait" | "stop"; title: string; note: string; hash?: string } | null;
type Saved = DoorData & { savedAt: string };
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "") as T; } catch { return d; } };
const time = (v: string) => new Date(v).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const sha = async (v: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const TONE = { go: "bg-[#0b6b3a] text-white", wait: "bg-marigold text-ink", stop: "bg-vermilion text-white" };

/** The door. The guest list and every scan live on this phone first, and reach the server whenever there is signal. */
export function Door({ slug, title }: { slug: string; title: string }) {
  const K = `door:${slug}`, Q = `doorq:${slug}`;
  const [list, setList] = useState<Saved | null>(null), [queue, setQueue] = useState<Scan[]>([]), [online, setOnline] = useState(true), [ready, setReady] = useState(false), [note, setNote] = useState("Loading the guest list…");
  const [find, setFind] = useState(""), [meal, setMeal] = useState(""), [say, setSay] = useState<Verdict>(null), [cam, setCam] = useState(false), [offline, setOffline] = useState(false);
  const listRef = useRef(list), queueRef = useRef(queue), busy = useRef(false), last = useRef({ code: "", at: 0 });
  const keepList = useCallback((v: Saved | null) => { listRef.current = v; setList(v); if (v) localStorage.setItem(K, JSON.stringify(v)); else localStorage.removeItem(K); }, [K]);
  const keepQueue = useCallback((v: Scan[]) => { queueRef.current = v; setQueue(v); if (v.length) localStorage.setItem(Q, JSON.stringify(v)); else localStorage.removeItem(Q); }, [Q]);
  const forget = useCallback((why: string) => { keepList(null); setNote(why); navigator.serviceWorker?.controller?.postMessage({ type: "forget" }); }, [keepList]);

  const sync = useCallback(async () => {
    if (busy.current) return; busy.current = true;
    try {
      const sending = queueRef.current;
      if (sending.length) {
        const r = await fetch(`/api/door/${slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scans: sending.slice(0, 200) }) });
        if (r.ok) { const { results } = (await r.json()) as { results: ScanResult[] }, done = new Set(results.map((x) => x.clientId)); keepQueue(queueRef.current.filter((s) => !done.has(s.clientId))); }
      }
      const r = await fetch(`/api/door/${slug}`);
      if (r.status === 403) { forget("You no longer have access to this door. The guest list has been removed from this phone."); return; }
      if (!r.ok) throw new Error("server");
      const fresh = (await r.json()) as DoorData;
      setOnline(true);
      if (fresh.over) { forget("This event is over. The guest list has been removed from this phone."); return; }
      keepList({ ...fresh, savedAt: new Date().toISOString() }); setNote("");
    } catch { setOnline(false); setNote(listRef.current ? "" : "No connection, and no guest list on this phone yet. Find signal once, then it works without."); } finally { busy.current = false; }
  }, [slug, keepList, keepQueue, forget]);

  useEffect(() => {
    /* A list past its event is removed even if the phone never comes back online. */
    const saved = read<Saved | null>(K, null), stale = saved?.endsAt && Date.now() > new Date(saved.endsAt).getTime() + 6 * 3_600_000;
    const start = setTimeout(() => {
      if (saved && !stale) { listRef.current = saved; setList(saved); setNote(""); } else if (stale) forget("This event is over. The guest list has been removed from this phone.");
      const q = read<Scan[]>(Q, []); queueRef.current = q; setQueue(q); setReady(true); void sync();
    }, 0);
    const again = () => void sync(), off = () => setOnline(false), t = setInterval(again, 20_000);
    addEventListener("online", again); addEventListener("offline", off);
    navigator.serviceWorker?.addEventListener("message", (e) => { if ((e.data as { type?: string })?.type === "kept") setOffline(true); });
    navigator.serviceWorker?.register("/sw.js").then(() => navigator.serviceWorker.ready).then((reg) => {
      const urls = performance.getEntriesByType("resource").map((r) => r.name).filter((u) => u.startsWith(`${location.origin}/_next/static/`));
      reg.active?.postMessage({ type: "keep", urls: [location.pathname, ...new Set(urls)] });
    }).catch(() => {});
    return () => { clearTimeout(start); clearInterval(t); removeEventListener("online", again); removeEventListener("offline", off); };
  }, [K, Q, sync, forget]);

  const waiting = useMemo(() => new Set(queue.map((q) => `${q.mealId ?? ""}:${q.codeHash}`)), [queue]);
  const served = useMemo(() => new Set(list?.served.filter((s) => s.mealId === meal).map((s) => s.ticketId)), [list, meal]);
  const isDone = useCallback((p: DoorPerson) => waiting.has(`${meal}:${p.codeHash}`) || (meal ? served.has(p.ticketId) : !!p.checkedInAt), [waiting, meal, served]);
  const push = useCallback((codeHash: string) => { keepQueue([...queueRef.current, { clientId: crypto.randomUUID(), codeHash, at: new Date().toISOString(), device: /iPhone|iPad/.test(navigator.userAgent) ? "iPhone" : /Android/.test(navigator.userAgent) ? "Android" : "Computer", mealId: meal || null }]); void sync(); }, [keepQueue, meal, sync]);
  const admit = useCallback((p: DoorPerson) => {
    if (isDone(p)) { setSay({ tone: "wait", title: p.name, note: meal ? "Already had this meal." : `Already checked in${p.checkedInAt ? ` at ${time(p.checkedInAt)}` : ""}. If this is a different person, ask for the name on the ticket.` }); navigator.vibrate?.([80, 60, 80]); return; }
    setSay({ tone: "go", title: p.name, note: meal ? "Meal marked." : "Come in." }); navigator.vibrate?.(120); push(p.codeHash);
  }, [isDone, meal, push]);
  const scanned = useCallback(async (code: string) => {
    if (code === last.current.code && Date.now() - last.current.at < 4000) return;
    last.current = { code, at: Date.now() };
    const hash = await sha(code); let p = listRef.current?.people.find((x) => x.codeHash === hash);
    if (!p) { await sync(); p = listRef.current?.people.find((x) => x.codeHash === hash); }
    if (p) admit(p); else { setSay({ tone: "stop", title: "Not on this list", note: "The ticket may be cancelled, for another event, or newer than the list on this phone.", hash }); navigator.vibrate?.([200, 80, 200]); }
  }, [admit, sync]);

  const people = list?.people ?? [], inside = people.filter(isDone).length, words = find.trim().toLowerCase();
  const shown = people.filter((p) => !words || p.name.toLowerCase().includes(words)).sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || a.name.localeCompare(b.name));
  return (
    <div className="mx-auto flex max-w-[680px] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1>{title}</h1><p className="flex flex-wrap gap-2 font-bold"><span className={`plate ${online ? "!bg-aqua" : "!bg-marigold"}`}>{online ? "Online" : "Offline, still working"}</span>{queue.length ? <span className="plate !bg-rose" data-testid="queued">{queue.length} to send</span> : null}</p></div>
      {note ? <p role="status" className="notice notice-warn">{note}</p> : null}
      {list ? <>
        <div className="flex items-end justify-between gap-4"><p className="text-[40px] leading-none font-extrabold" data-testid="inside">{inside}<span className="text-[20px] font-bold"> of {people.length} {meal ? "served" : "inside"}</span></p>
          {list.meals.length ? <label className="font-bold">Mode<select className="input" value={meal} onChange={(e) => { setMeal(e.target.value); setSay(null); }}><option value="">Door</option>{list.meals.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label> : null}</div>
        <div aria-live="assertive" aria-atomic="true">{say ? <div className={`rounded-xl border-4 border-ink p-5 ${TONE[say.tone]}`} data-testid="verdict"><p className="text-[34px] leading-tight font-extrabold">{say.title}</p><p className="text-[18px] font-bold">{say.note}</p>{say.hash ? <button type="button" className="btn btn-white mt-3" onClick={() => { push(say.hash!); setSay({ tone: "wait", title: "Let in, check later", note: "An organiser will see this in the conflict list." }); }}>Let them in and check later</button> : null}</div> : null}</div>
        {cam ? <Camera onCode={scanned} onStop={() => setCam(false)} /> : <button type="button" className="btn !min-h-[64px] !text-[20px]" onClick={() => setCam(true)}>Scan a ticket</button>}
        <label className="font-bold">Find by name<input className="input" type="search" value={find} onChange={(e) => setFind(e.target.value)} autoComplete="off" /></label>
        <ul className="flex flex-col">{shown.slice(0, words ? 60 : 30).map((p) => { const done = isDone(p); return <li key={p.ticketId} className="flex items-center justify-between gap-3 border-b border-[#d9ccb6] py-2"><span className="text-[18px] font-bold">{p.name}{p.kind !== "builder" ? <span className="plate ml-2">{p.kind}</span> : null}</span>{done ? <span className="font-bold text-peacock">{meal ? "Served" : "Inside"}{!meal && p.checkedInAt ? `, ${time(p.checkedInAt)}` : ""}</span> : <button type="button" className="btn btn-white" onClick={() => admit(p)}>{meal ? "Mark meal" : "Check in"}<span className="sr-only"> {p.name}</span></button>}</li>; })}</ul>
        {shown.length > (words ? 60 : 30) ? <p>{shown.length - (words ? 60 : 30)} more. Type a name to find them.</p> : null}{!shown.length ? <p>No name matches. Check the spelling, or scan the ticket.</p> : null}
        <p className="text-[14px]">List saved on this phone at {time(list.savedAt)}. {offline ? "This page now opens without internet." : ""} It is deleted when the event ends.</p></> : null}
      {ready ? <span data-testid="ready" hidden /> : null}
    </div>
  );
}

type Detector = { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> };
function Camera({ onCode, onStop }: { onCode: (code: string) => Promise<void>; onStop: () => void }) {
  const video = useRef<HTMLVideoElement>(null), [error, setError] = useState("");
  useEffect(() => {
    let stop = false, stream: MediaStream | null = null, timer: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } } }); } catch { setError("The camera did not open. Allow it in the browser's settings, or find people by name."); return; }
      if (stop || !video.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      video.current.srcObject = stream; await video.current.play().catch(() => {});
      const Native = (window as unknown as { BarcodeDetector?: new (o: object) => Detector }).BarcodeDetector, native = Native ? new Native({ formats: ["qr_code"] }) : null;
      const jsqr = native ? null : (await import("jsqr")).default, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const look = async () => {
        const v = video.current; if (stop || !v) return;
        let code = "";
        try {
          if (v.readyState >= 2) { if (native) code = (await native.detect(v))[0]?.rawValue ?? ""; else if (jsqr) { const s = Math.min(1, 640 / v.videoWidth); canvas.width = v.videoWidth * s; canvas.height = v.videoHeight * s; ctx.drawImage(v, 0, 0, canvas.width, canvas.height); const d = ctx.getImageData(0, 0, canvas.width, canvas.height); code = jsqr(d.data, d.width, d.height, { inversionAttempts: "dontInvert" })?.data ?? ""; } }
          if (code) await onCode(code);
        } catch { /* a bad frame is normal */ }
        timer = setTimeout(look, native ? 160 : 220);
      };
      void look();
    })();
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onCode]);
  return <div className="flex flex-col gap-3">{error ? <p role="alert" className="notice notice-bad">{error}</p> : <video ref={video} playsInline muted className="aspect-[4/3] w-full rounded-xl border-4 border-ink bg-ink object-cover" />}<button type="button" className="btn btn-white" onClick={onStop}>Stop the camera</button></div>;
}
