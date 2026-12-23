"use client";
import { useEffect, useRef } from "react";

/** Pop-ups on scroll, and pausing loops nobody can see. Lives inside each page, so it starts only when that page is ready. Without JavaScript everything is simply visible. */
export function Motion() {
  useEffect(() => {
    const loops = new IntersectionObserver((es) => es.forEach((e) => e.target.setAttribute("data-loops", e.isIntersecting ? "on" : "off")), { rootMargin: "100px" });
    document.querySelectorAll("[data-loops]").forEach((e) => loops.observe(e));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => loops.disconnect();
    const pops = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.remove("wait"); e.target.classList.add("go"); pops.unobserve(e.target); } }), { threshold: 0.12 });
    document.querySelectorAll(".pop").forEach((e) => { if (e.getBoundingClientRect().top > innerHeight) { e.classList.add("wait"); pops.observe(e); } });
    return () => { loops.disconnect(); pops.disconnect(); };
  }, []);
  return null;
}
/** The pickleball that rolls along the bottom as you scroll. */
export function RollingBall({ children }: { children?: React.ReactNode }) {
  const ball = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const roll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => {
      const t = scrollY / (document.documentElement.scrollHeight - innerHeight) || 0, x = t * (innerWidth - 46);
      if (ball.current) ball.current.style.transform = `translateX(${x}px) rotate(${x * 2.5}deg)`;
    }); };
    addEventListener("scroll", roll, { passive: true }); addEventListener("resize", roll); roll();
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", roll); removeEventListener("resize", roll); };
  }, []);
  return <div aria-hidden="true" className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-[9] h-[7px] bg-ink"><div ref={ball} className="absolute bottom-[5px] left-0 h-[46px] w-[46px]">{children}</div></div>;
}

/** The horn sounds only when somebody presses it. */
export function HornButton({ className = "" }: { className?: string }) {
  const ac = useRef<AudioContext | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /* The button answers first. Lamps and sound follow a frame later, because they take a slow phone a moment. */
  const press = () => requestAnimationFrame(() => setTimeout(honk));
  function honk() {
    const lamps = document.querySelectorAll<SVGElement>(".glow");
    lamps.forEach((g) => { g.style.opacity = "1"; });
    clearTimeout(timer.current); timer.current = setTimeout(() => lamps.forEach((g) => { g.style.opacity = ".55"; }), 850);
    if (!window.AudioContext) return;
    const c = (ac.current ??= new AudioContext()), t = c.currentTime, g = c.createGain();
    g.gain.value = 0.0001; g.connect(c.destination);
    for (const [d, f] of [[0, 392], [0.16, 494], [0.32, 587], [0.48, 494], [0.64, 392]] as const) for (const k of [1, 1.26]) {
      const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f * k; o.connect(g); o.start(t + d); o.stop(t + d + 0.15);
    }
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.02); g.gain.setValueAtTime(0.07, t + 0.74); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.82);
  }
  return <button type="button" onClick={press} className={`btn !border-marigold !bg-ink !px-7 !text-marigold ${className}`}>Press the horn</button>;
}
