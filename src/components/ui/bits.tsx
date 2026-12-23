"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Shares through the phone's own sheet where there is one, and copies the link everywhere else. */
export function ShareButton({ title, path, className = "btn btn-ghost" }: { title: string; path: string; className?: string }) {
  const [said, say] = useState("");
  async function share() {
    const url = new URL(path, location.origin).href;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url); say("Link copied");
    } catch (e) { if ((e as Error).name !== "AbortError") say(url); }
  }
  return <><button type="button" className={className} onClick={share}>{said || "Share"}</button><span role="status" className="sr-only">{said}</span></>;
}
export function CopyButton({ text, label = "Copy", className = "btn btn-white btn-sm" }: { text: string; label?: string; className?: string }) {
  const [done, set] = useState(false);
  return <button type="button" className={className} onClick={() => navigator.clipboard.writeText(text).then(() => set(true), () => window.prompt("Copy this:", text))}><span role="status">{done ? "Copied" : label}</span></button>;
}
export const PrintButton = ({ children = "Print" }: { children?: React.ReactNode }) => <button type="button" className="btn btn-white no-print" onClick={() => window.print()}>{children}</button>;

interface Turnstile { render(el: HTMLElement, o: object): string; reset(id: string): void; remove(id: string): void }
/** Bot check. Renders nothing when no key is set, so local work needs no Cloudflare account. */
export function BotCheck({ siteKey }: { siteKey?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!siteKey) return;
    let id = "", gone = false;
    const api = () => (window as unknown as { turnstile?: Turnstile }).turnstile;
    const draw = () => { if (!gone && !id && box.current && api()) id = api()!.render(box.current, { sitekey: siteKey }); };
    const src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    let tag = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (!tag) { tag = document.createElement("script"); tag.src = src; tag.async = true; document.head.append(tag); }
    tag.addEventListener("load", draw); draw();
    /* A token works once, so every answer from the server needs a new one. */
    const again = () => { if (id) api()?.reset(id); };
    window.addEventListener("hh:form-result", again);
    return () => { gone = true; tag.removeEventListener("load", draw); window.removeEventListener("hh:form-result", again); if (id) api()?.remove(id); };
  }, [siteKey]);
  return siteKey ? <div ref={box} className="min-h-[65px]" /> : null;
}

/** Refreshes a server-rendered page on a timer, only while somebody is looking at it. */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) router.refresh(); }, seconds * 1000); return () => clearInterval(t); }, [seconds, router]);
  return null;
}
