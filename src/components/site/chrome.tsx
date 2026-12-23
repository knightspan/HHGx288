import Link from "@/components/ui/link";
import type { ReactNode } from "react";
import { AurixysName, C, HHLockup, NightSky, PatternBand, PickleballSun, Two88Logo } from "../art";
import { Motion, RollingBall } from "../art/motion";
import { getActor } from "@/lib/server";
import { isAnyStaff } from "@/lib/actor";
import { CREDITS } from "@/lib/content";
import { isProduction } from "@/lib/env";

const NAV = [["/events", "Events"], ["/venue", "Venue"], ["/partners", "Partners"], ["/faq", "FAQ"]] as const;

export async function SiteHeader() {
  const a = await getActor();
  return (
    <nav aria-label="Main" className="wrap flex !max-w-[1440px] flex-wrap items-center gap-x-[30px] pt-4 pb-2">
      <div className="mr-auto flex items-center gap-[18px] max-[359px]:gap-2.5"><HHLockup /><span aria-hidden="true" className="text-[26px] leading-none font-bold text-marigold">×</span><Two88Logo width="clamp(68px,6.2vw,90px)" sizes="90px" /></div>
      <div className="flex w-full flex-wrap gap-x-[15px] md:w-auto md:gap-x-[30px]">{[...NAV, ["/me", a.profileId ? "My pass" : "Find my pass"] as const, ...(isAnyStaff(a) ? [["/admin", "Admin"] as const] : [])].map(([href, label]) => <Link key={href} href={href} className="py-3 text-[16px] font-bold text-ivory no-underline hover:underline md:text-[18px]">{label}</Link>)}</div>
    </nav>
  );
}

export function SiteFooter() {
  const links = [["/events", "Events"], ["/venue", "Venue"], ["/partners", "Partner with us"], ["/builders", "Builders"], ["/playbook", "How we run events"], ["/about", "About"], ["/faq", "FAQ"], ["/me", "My pass"], ["/code-of-conduct", "Code of conduct"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/refunds", "Refunds"], ...(isProduction ? [] : [["/dev", "Dev tools"]])] as const;
  return (
    <footer className="bg-vermilion text-white">
      <div className="wrap flex flex-wrap items-center gap-x-9 gap-y-2 py-6 font-bold">
        <div className="mr-auto flex items-center gap-4 max-[359px]:gap-2.5"><HHLockup crownColour={C.night} /><span aria-hidden="true" className="text-2xl leading-none">×</span><Two88Logo width="clamp(68px,6vw,84px)" sizes="84px" /></div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 text-[17px]">{links.map(([href, label]) => <Link key={href} href={href} className="py-2.5 text-white underline underline-offset-4">{label}</Link>)}</nav>
      </div>
      <PatternBand a={C.marigold} b={C.aqua} />
      <div className="bg-night text-ivory"><div className="wrap pt-8 pb-16">
        <p className="mb-3 text-[20px] font-bold text-rose">A collaboration with</p>
        <a href={CREDITS.site} target="_blank" rel="noopener noreferrer" className="block w-full max-w-[720px]"><AurixysName className="w-full" /><span className="sr-only"> (opens in a new tab)</span></a>
        <ul aria-label="The Aurixys team" className="mt-7 grid gap-x-9 gap-y-4 md:grid-cols-3">{CREDITS.team.map((m, i) => (
          <li key={m.name} className="border-t-[5px] pt-2.5" style={{ borderColor: [C.marigold, C.aqua, C.rose][i % 3] }}><p className="display text-[25px] leading-tight">{m.name}</p>
            <p className="flex flex-wrap items-center gap-x-5 text-[17px]">{([["LinkedIn", m.linkedin], ["X", m.x]] as const).filter(([, href]) => href).map(([label, href]) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center font-bold text-marigold underline underline-offset-4">{label}<span className="sr-only"> profile of {m.name} (opens in a new tab)</span></a>))}{m.note ? <span>{m.note}</span> : null}</p></li>))}</ul>
      </div></div>
    </footer>
  );
}

/** The dark painted opening every inner page shares. */
export function PageHero({ title, intro, children, sky = true }: { title: ReactNode; intro?: ReactNode; children?: ReactNode; sky?: boolean }) {
  return (
    <>
      <header className="relative overflow-hidden bg-night">
        {sky ? <><NightSky className="opacity-60" /><div aria-hidden="true" className="hero-shade absolute inset-0" /></> : null}
        <div className="relative"><SiteHeader />
          <div className="wrap !max-w-[1440px] pt-[clamp(28px,4vw,60px)] pb-[clamp(56px,7vw,110px)]">
            <h1 className="max-w-[14em] text-[clamp(46px,7.4vw,112px)] leading-[.94] text-ivory" style={{ textShadow: `${[1, 2, 3, 4, 5].map((i) => `${i}px ${i}px 0 ${C.vermilion}`).join(",")},${[6, 7, 8].map((i) => `${i}px ${i}px 0 ${C.ink}`).join(",")}`, textWrap: "balance" }}>{title}</h1>
            {intro ? <div className="mt-7 max-w-[33em] text-[clamp(20px,1.8vw,25px)] leading-[1.38] font-bold">{intro}</div> : null}
            {children ? <div className="mt-7">{children}</div> : null}
          </div>
        </div>
      </header>
      <PatternBand /><Motion />
    </>
  );
}
export function Page({ children }: { children: ReactNode }) {
  return <><a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3 focus:text-ink">Skip to content</a>{children}<RollingBall><PickleballSun className="h-full w-full" /></RollingBall></>;
}
const TONES = { ivory: "bg-ivory text-ink on-light", rose: "bg-rose text-ink on-light", marigold: "bg-marigold text-ink on-light", night: "bg-night text-ivory", peacock: "bg-peacock text-ivory", vermilion: "bg-vermilion text-white" };
export function Section({ tone = "ivory", children, id, tight, className = "" }: { tone?: keyof typeof TONES; children: ReactNode; id?: string; tight?: boolean; className?: string }) {
  return <section id={id} className={`${TONES[tone]} ${className}`}><div className={`wrap ${tight ? "sec-tight" : "sec"}`}>{children}</div></section>;
}
export const Notice = ({ tone = "", children }: { tone?: "" | "ok" | "bad" | "warn"; children: ReactNode }) => <div className={`notice ${tone ? `notice-${tone}` : ""}`}>{children}</div>;
/** A fixed, small subset of Markdown: headings, bullets and paragraphs. Never HTML, never links from user text. */
export function RichText({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`prose-hh ${className}`}>
      {text.split(/\n{2,}/).flatMap((block, i) => {
        const [head, ...rest] = block.split("\n");
        const out: ReactNode[] = [];
        let body = block;
        if (head!.startsWith("## ")) { out.push(<h2 key={`h${i}`}>{head!.slice(3)}</h2>); body = rest.join("\n"); }
        if (!body.trim()) return out;
        const lines = body.split("\n");
        out.push(lines.every((l) => l.startsWith("- ")) ? <ul key={i}>{lines.map((l, k) => <li key={k}>{l.slice(2)}</li>)}</ul> : <p key={i} className="whitespace-pre-line">{body}</p>);
        return out;
      })}
    </div>
  );
}
/** Links typed by users: https only, and marked so they pass on no trust. */
export function UserLink({ href, children, className = "link" }: { href: string | null | undefined; children: ReactNode; className?: string }) {
  if (!href?.startsWith("https://")) return null;
  return <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={className}>{children}<span className="sr-only"> (opens in a new tab)</span></a>;
}
export const Faqs = ({ items }: { items: readonly { question: string; answer: string }[] }) => <div>{items.map((f, i) => (
  <details key={f.question} open={i === 0} className="border-t-4 border-marigold"><summary className="py-5 text-[23px] leading-[1.3] font-extrabold">{f.question}</summary><p className="mb-[26px] max-w-[34em] text-[20px] whitespace-pre-line">{f.answer}</p></details>
))}</div>;
