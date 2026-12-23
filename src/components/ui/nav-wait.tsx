"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
/** The loading state for every page. It shows after a short wait, so quick pages never flash it.
    A loading.tsx file would start the response early, and then a missing page could no longer answer 404. */
export function NavWait() {
  const here = `${usePathname()}?${useSearchParams()}`, [from, setFrom] = useState<string | null>(null), waiting = from === here;
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a");
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download") || a.origin !== location.origin || a.pathname.startsWith("/api/")) return;
      if (a.pathname + a.search === location.pathname + location.search) return;
      clearTimeout(t); t = setTimeout(() => setFrom(`${location.pathname}?${new URLSearchParams(location.search)}`), 250);
    };
    addEventListener("click", click);
    const stop = setTimeout(() => setFrom(null), 15_000);
    return () => { removeEventListener("click", click); clearTimeout(t); clearTimeout(stop); };
  }, [here]);
  return <div role="status" className="no-print pointer-events-none fixed inset-x-0 top-0 z-[60]">{waiting ? <><div className="nav-wait h-[6px] origin-left bg-marigold" /><span className="mx-auto mt-3 block w-fit rounded-lg border-[3px] border-ink bg-marigold px-4 py-1 font-bold text-ink">Loading…</span></> : null}</div>;
}
