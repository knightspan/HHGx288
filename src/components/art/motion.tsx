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
type Key = readonly [at: number, value: number];
const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** Where a value is at time t, easing from one key to the next. */
function along(t: number, keys: readonly Key[]): number {
  const i = keys.findIndex(([at]) => at >= t);
  if (i < 0) return keys.at(-1)![1];
  if (!i) return keys[0]![1];
  const [t0, a] = keys[i - 1]!, [t1, b] = keys[i]!, u = (t - t0) / (t1 - t0);
  return a + (b - a) * u * u * (3 - 2 * u);
}
const arc = (u: number, a: number, top: number, b: number) => (1 - u) ** 2 * a + 2 * u * (1 - u) * top + u * u * b;

/* The serve, in the truck drawing's own units. The painted ball leaves the crest, the left paddle taps it over the sun, the right one
   smashes it down to the rail. Each paddle turns around the end of its handle. */
const PADDLES = [
  { pivot: [350, 302], out: [[0, 0], [.2, 1]], reach: [-50, -150], turn: [[0, 0], [.2, -24], [.27, -24], [.33, 26], [.44, 44], [.75, 6]] },
  { pivot: [850, 302], out: [[.12, 0], [.34, 1]], reach: [50, -150], turn: [[.12, 0], [.36, 16], [.52, 16], [.61, -42], [.7, -64], [.92, -10]] },
] as const;
const CREST = [600, 196], HIT = .32, SMASH = .6, FLOOR = .86, BALL = 46;
/** Where the ball meets a paddle: just in front of its face, which leans `lean` degrees and sits 176 units up the handle. */
const meet = (i: 0 | 1, lean: number, size: number) => { const { pivot: [x, y], reach: [a, b] } = PADDLES[i], r = lean * Math.PI / 180, side = i ? -1 : 1;
  return [x + a + 176 * size * Math.sin(r) + 38 * side, y + b - 176 * size * Math.cos(r) - 20]; };
const WORDS = [["Dink.", HIT, "#ffd2c4"], ["Drive.", SMASH, "#3fbdb4"], ["Deploy.", FLOOR, "#fff6e8"]] as const;

/** The pickleball that rolls along the bottom as you scroll. With `serve`, it starts on the truck: scrolling pulls two paddles out of the
    roof and they hit it down the page. It follows the scroll both ways, so it never holds anybody up. */
export function RollingBall({ children, serve }: { children?: React.ReactNode; serve?: boolean }) {
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = rail.current;
    if (!bar || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ball = bar.querySelector<HTMLElement>("[data-ball]")!, words = [...bar.querySelectorAll<HTMLElement>("[data-word]")];
    const truck = serve ? document.querySelector<SVGElement>("[data-serve]") : null, paddles = [...(truck?.querySelectorAll(".roof-paddle") ?? [])];
    let frame = 0, now = truck ? 0 : 1;
    const draw = () => {
      frame = 0;
      const rolled = (scrollY / (document.documentElement.scrollHeight - innerHeight) || 0) * (innerWidth - BALL);
      const place = (x: number, y: number, size = 1, spin = 0) => { ball.style.transform = `translate(${x}px, ${y}px) rotate(${rolled * 2.5 + spin}deg) scale(${size})`; };
      if (!truck) return place(rolled, 0);
      const box = truck.getBoundingClientRect(), unit = box.width / 1080, span = Math.max(300, Math.min((box.top + scrollY) * 1.12, innerHeight * .72)), goal = clamp(scrollY / span);
      now = Math.abs(goal - now) < .003 ? goal : now + (goal - now) * .2;
      if (now !== goal) again();
      ball.style.opacity = now ? "1" : "0";
      /* A wide screen has room for bigger paddles. */
      const grow = innerWidth < 768 ? 0 : .35;
      paddles.forEach((p, i) => { const { pivot: [x, y], ...k } = PADDLES[i]!, o = along(now, k.out); p.setAttribute("transform", `translate(${x + k.reach[0] * o} ${y + k.reach[1] * o}) rotate(${along(now, k.turn)}) scale(${1 + grow * o}) translate(${-x} ${-y})`); });
      /* From drawing units to the ball's own corner on the rail. */
      const floor = bar.getBoundingClientRect().bottom - 5 - BALL;
      const at = ([x, y]: readonly number[]) => [box.left + (x! - 60) * unit - BALL / 2, box.top + (y! + 186) * unit - BALL / 2 - floor] as const;
      const [ax, ay] = at(CREST), [lx, ly] = at(meet(0, -5, 1 + grow)), [rx, ry] = at(meet(1, -11, 1 + grow)), land = Math.min(innerWidth - BALL, rolled + innerWidth * .3), spin = (now - 1) * 900;
      const size = 1 + (Math.max(1, 116 * unit / BALL) - 1) * (1 - clamp(now / HIT));
      if (now < HIT) { const u = clamp((now - .05) / (HIT - .05)); place(ax + (lx - ax) * u, arc(u, ay, ly - 190 * unit, ly), size, spin); }
      else if (now < SMASH) { const u = (now - HIT) / (SMASH - HIT); place(lx + (rx - lx) * u, arc(u, ly, ly - 250 * unit, ry), size, spin); }
      else if (now < FLOOR) { const u = (now - SMASH) / (FLOOR - SMASH); place(rx + (land - rx) * u, ry - ry * u ** 1.5, 1, spin); }
      else { const u = (now - FLOOR) / (1 - FLOOR); place(land + (rolled - land) * u, -4 * 70 * u * (1 - u), 1, spin); }
      words.forEach((w, i) => {
        const u = (now - WORDS[i]![1]) / .13, [x, y] = ([[lx - 96, ly - 14], [rx + 40, ry - 14], [land + 10, -34]] as const)[i]!;
        w.style.opacity = String(u < 0 || u > 1 ? 0 : 1 - Math.max(0, u - .6) / .4);
        w.style.transform = `translate(${Math.max(8, Math.min(x, innerWidth - 116))}px, ${y - 30 - 22 * clamp(u)}px) rotate(-6deg) scale(${.7 + .3 * clamp(u * 5)})`;
      });
    };
    const again = () => { frame ||= requestAnimationFrame(draw); };
    addEventListener("scroll", again, { passive: true }); addEventListener("resize", again); again();
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", again); removeEventListener("resize", again); };
  }, [serve]);
  return (
    <div ref={rail} data-rail aria-hidden="true" className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-[9] h-[7px] bg-ink">
      {serve ? WORDS.map(([word, , colour]) => <span key={word} data-word className="display absolute bottom-[5px] left-0 text-[34px] leading-none opacity-0" style={{ color: colour, textShadow: "2px 2px 0 #0a0c2a,-2px 2px 0 #0a0c2a,2px -2px 0 #0a0c2a,-2px -2px 0 #0a0c2a,4px 4px 0 #0a0c2a" }}>{word}</span>) : null}
      <div data-ball className="absolute bottom-[5px] left-0 h-[46px] w-[46px]">{children}</div>
    </div>
  );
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
