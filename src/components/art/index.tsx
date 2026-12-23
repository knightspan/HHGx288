import Image from "next/image";
import Link from "@/components/ui/link";
import type { CSSProperties, ReactNode } from "react";
import { useId } from "react";
import { bandPattern, C, crown, lotus, mark, medallion, type MedallionKind, paddle, pball, rally } from "./draw";
import { AURIXYS } from "./generated/aurixys";
import { METRO } from "./generated/metro";
import { SKYLINE } from "./generated/skyline";
import { TRUCK } from "./generated/truck";

/* All drawings are fixed strings made at build time, never user input, so setting them as HTML is safe. */
const svg = (html: string) => ({ __html: html });
type P = { className?: string; style?: CSSProperties };

/** The headlights glow through HornButton, which finds .glow inside this drawing. */
export const Truck = ({ serve, className = "w-[max(100%,620px)]" }: { serve?: boolean; className?: string }) => <svg data-loops data-serve={serve || undefined} role="img" aria-label="A painted Indian truck driving out of a marigold sun, its headlights on, with a 288 badge on the grille and the number plate HR 26 HH 2027"
  viewBox="60 -186 1080 986" className={`relative left-1/2 block h-auto max-w-none -translate-x-1/2 overflow-visible ${className}`} dangerouslySetInnerHTML={svg(serve ? SERVING : TRUCK)} />;
/** The same truck with its two roof paddles in groups of their own, so RollingBall can pull them out. */
const SERVING = TRUCK.replace(/<g transform="translate\((?:262|938) 150\)[\s\S]*?(?=<g transform="translate\(938 150\)|<ellipse cx="600" cy="784")/g, (paddle) => `<g class="roof-paddle">${paddle}</g>`);
/** The Metro runs along the viaduct inside this drawing. */
export const Skyline = ({ className = "mt-5 w-[max(100%,900px)]" }: P) => <svg data-loops role="img" aria-label="An illustrated Gurgaon skyline with leaning glass towers, a prow-shaped tower and the metro running past"
  viewBox="0 -10 1440 590" className={`relative left-1/2 block h-auto max-w-none -translate-x-1/2 ${className}`} dangerouslySetInnerHTML={svg(SKYLINE)} />;
/** The picture stays still and the train is a small layer over it, so only the train is redrawn. */
export const NightSky = ({ className = "" }: P) => <div aria-hidden="true" className={`absolute inset-0 overflow-hidden ${className}`}>
  {/* eslint-disable-next-line @next/next/no-img-element -- an SVG gains nothing from the image optimiser */}
  <img src="/art/night.svg" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover object-bottom" />
  <svg data-loops viewBox="0 0 1440 1200" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" dangerouslySetInnerHTML={svg(METRO)} />
</div>;
export const PickleballSun = ({ className, style, fill = C.marigold }: P & { fill?: string }) => <svg aria-hidden="true" viewBox="0 0 100 100" className={className} style={style} dangerouslySetInnerHTML={svg(`<circle cx="50" cy="50" r="50" fill="${C.ink}"/>${pball(50, 50, 45, fill)}`)} />;
export const Paddle = ({ className, face = C.orange, star = C.rose, tilt = 18 }: P & { face?: string; star?: string; tilt?: number }) => <svg aria-hidden="true" viewBox="-130 -120 260 330" className={className} dangerouslySetInnerHTML={svg(paddle(0, 0, tilt, face, star))} />;
export const Rally = () => <svg data-loops role="img" aria-label="Two painted paddles rally a pickleball over a net" viewBox="0 0 1200 380" className="block h-auto w-full" dangerouslySetInnerHTML={svg(rally())} />;
export const Lotus = ({ className, a = C.vermilion, b = C.orange, c = C.rose }: P & { a?: string; b?: string; c?: string }) => <svg aria-hidden="true" viewBox="-26 -26 52 52" className={className} dangerouslySetInnerHTML={svg(lotus(0, 0, 25, a, b, c))} />;
export const Medallion = ({ kind, className = "block w-[min(270px,80%)]" }: P & { kind: MedallionKind }) => <svg aria-hidden="true" viewBox="0 0 300 300" className={className} dangerouslySetInnerHTML={svg(medallion(kind))} />;
export function PatternBand({ bg = C.ink, a = C.vermilion, b = C.peacock, c = C.marigold }: { bg?: string; a?: string; b?: string; c?: string }) {
  const id = `band${useId().replace(/[^\w]/g, "")}`;
  return <svg aria-hidden="true" width="100%" height="44" className="block" style={{ background: bg }} dangerouslySetInnerHTML={svg(bandPattern(id, a, b, c))} />;
}
export const BandAqua = () => <PatternBand a={C.aqua} b={C.marigold} />;
export const HHMark = ({ className, style, h = C.ivory, crownColour = C.vermilion, ball = C.marigold, dot = C.ink }: P & { h?: string; crownColour?: string; ball?: string; dot?: string }) =>
  <svg aria-hidden="true" viewBox="0 0 240 232" className={`block h-auto flex-none ${className ?? ""}`} style={style} dangerouslySetInnerHTML={svg(mark(h, crownColour, ball, dot))} />;
export const HHLockup = ({ crownColour = C.vermilion, href = "/" }: { crownColour?: string; href?: string }) => (
  <Link href={href} aria-label="Hacker House Gurgaon home" className="flex items-center gap-3.5 text-ivory no-underline">
    <HHMark className="w-[clamp(44px,4.2vw,60px)]" crownColour={crownColour} />
    <span className="display text-left text-[clamp(20px,1.8vw,26px)] leading-[.98] whitespace-nowrap">Hacker House<br />Gurgaon</span>
  </Link>
);
/** Two88's own logo. Resized only. */
export const Two88Logo = ({ width, sizes = "300px", priority }: { width: string; sizes?: string; priority?: boolean }) =>
  <Image src="/logos/two88-logo.png" alt="288, the Two88 logo" width={1259} height={537} sizes={sizes} priority={priority} style={{ width, height: "auto", display: "block" }} />;
export const NumberPlate = ({ children, small }: { children: ReactNode; small?: boolean }) => <span className={`plate ${small ? "plate-sm" : "whitespace-nowrap"}`}>{children}</span>;
export function Milestone({ hindi, city, here }: { hindi: string; city: string; here?: boolean }) {
  return (
    <div className="pop box-border flex max-w-[170px] flex-[1_0_100px] flex-col overflow-hidden rounded-t-[80px] border-[5px] border-b-0 border-ink bg-white text-center text-ink" style={{ height: here ? 192 : 156 }}>
      <div className="box-border flex flex-none items-end justify-center pb-2 text-[19px] font-extrabold" style={{ background: here ? C.vermilion : C.marigold, color: here ? "#fff" : C.ink, height: here ? 76 : 58 }}>{here ? "Stop here" : "NH 48"}</div>
      <div className="flex flex-1 flex-col justify-center gap-1"><span lang="hi" className="display leading-tight" style={{ fontSize: here ? 25 : 21 }}>{hindi}</span><span className="font-extrabold" style={{ fontSize: here ? 20 : 17 }}>{city}</span></div>
    </div>
  );
}
export function CrownPanel({ title, children, bg, fg = C.ivory, accent, delay = 0, as: Tag = "h3", compact }: { compact?: boolean; title: ReactNode; children: ReactNode; bg: string; fg?: string; accent: string; delay?: number; as?: "h2" | "h3" }) {
  return (
    <article className="pop flex flex-col" style={{ "--d": `${delay}s` } as CSSProperties}>
      <svg aria-hidden="true" viewBox="0 0 300 90" className="block w-full" dangerouslySetInnerHTML={svg(crown(accent))} />
      <div className={`box-border flex-1 rounded-b-[18px] border-8 border-t-0 border-ink ${compact ? "px-5 pt-4 pb-5" : "min-h-[270px] px-7 pt-[30px] pb-9"}`} style={{ background: bg, color: fg }}>
        <Tag className={compact ? "mb-2.5 text-[28px] leading-[1.08]" : "mb-4 text-[36px] leading-[1.06]"} style={{ color: accent }}>{title}</Tag>{children}
      </div>
    </article>
  );
}
export const Road = () => <div aria-hidden="true" data-loops className="flex h-14 items-center overflow-hidden border-t-[6px] border-marigold bg-ink"><div className="road h-[9px] w-[calc(100%+130px)] flex-none" style={{ background: `repeating-linear-gradient(90deg,${C.ivory} 0 70px,transparent 70px 130px)` }} /></div>;
/** The name AURIXYS in its own letters, painted like the truck: gold, a red edge, and a light that runs across it. */
export function AurixysName({ className = "" }: P) {
  const id = `ax${useId().replace(/[^\w]/g, "")}`, [x, y, w, h] = AURIXYS.viewBox.split(" ").map(Number) as [number, number, number, number];
  return (
    <svg data-loops role="img" aria-label="Aurixys" viewBox={`${x} ${y} ${w + 60} ${h + 60}`} className={`block h-auto ${className}`}>
      <defs><path id={id} d={AURIXYS.d} /><clipPath id={`${id}c`}><use href={`#${id}`} /></clipPath>
        <linearGradient id={`${id}g`} x2="0" y2="1"><stop stopColor={C.ivory} /><stop offset=".5" stopColor={C.marigold} /><stop offset="1" stopColor={C.orange} /></linearGradient>
        <linearGradient id={`${id}s`}><stop stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".95" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
      {Array.from({ length: 12 }, (_, i) => 48 - i * 4).map((n) => <use key={n} href={`#${id}`} x={n} y={n} fill={C.vermilion} />)}
      <use href={`#${id}`} fill={`url(#${id}g)`} />
      <g clipPath={`url(#${id}c)`}><g className="shine"><rect x={x - 1300} y={y - 40} width="800" height={h + 80} fill={`url(#${id}s)`} transform="skewX(-18)" /></g></g>
    </svg>
  );
}
export { C } from "./draw";
