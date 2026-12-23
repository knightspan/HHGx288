import Link from "@/components/ui/link";
import type { ReactNode } from "react";
import { rupees } from "@/lib/money";

export const Tile = ({ label, value, note, href }: { label: string; value: ReactNode; note?: ReactNode; href?: string }) => {
  const body = <><p className="font-bold">{label}</p><p className="text-[30px] leading-tight font-extrabold tabular-nums">{value}</p>{note ? <p className="text-[14px]">{note}</p> : null}</>;
  return href ? <Link href={href} className="card block no-underline hover:bg-[#fffaf1]">{body}</Link> : <div className="card">{body}</div>;
};
export const Tiles = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{children}</div>;
/** One measure against one target. The numbers are always written out, so the bar only helps. */
export function Meter({ label, value, target, money }: { label: string; value: number; target: number; money?: boolean }) {
  const pct = target ? Math.round((value / target) * 100) : 0, show = (n: number) => (money ? rupees(n) : String(n));
  return <div><div className="mb-1 flex flex-wrap justify-between gap-2"><span className="font-bold">{label}</span><span className="tabular-nums">{show(value)}{target ? ` of ${show(target)}, ${pct}%` : ", no target set"}</span></div><div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, pct)} className="h-3 overflow-hidden rounded-full border-2 border-ink bg-[#d5e6e5]"><div className="h-full bg-peacock" style={{ width: `${Math.min(100, pct)}%` }} /></div></div>;
}
export function Table({ head, children, empty, caption }: { head: ReactNode[]; children: ReactNode; empty?: ReactNode; caption: string }) {
  return empty ? <p className="card">{empty}</p> : <div className="scroll-x" tabIndex={0} role="region" aria-label={caption}><table className="tbl"><caption className="sr-only">{caption}</caption><thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
const TONE: Record<string, string> = { confirmed: "#CDEBE7", checked_in: "#3FBDB4", accepted: "#CDEBE7", waitlisted: "#FFE9B8", offered: "#FFB81F", pending: "#FFB81F", submitted: "#FFE9B8", in_review: "#FFE9B8", declined: "#F1ECE2", cancelled: "#F1ECE2", no_show: "#FFD2C4", expired: "#F1ECE2", failed: "#FFD2C4", bounced: "#FFD2C4", refund_due: "#FFE9B8", paid: "#CDEBE7", open: "#FFB81F", live: "#3FBDB4", red: "#FF9B85", amber: "#FFB81F", green: "#3FBDB4" };
export const Tag = ({ s }: { s: string }) => <span className="plate whitespace-nowrap" style={{ background: TONE[s] ?? "#fff" }}>{s.replace(/_/g, " ")}</span>;
export const Block = ({ title, children, help, id }: { title: string; children: ReactNode; help?: ReactNode; id?: string }) => <section id={id} className="mb-9 min-w-0"><h2 className="mb-1">{title}</h2>{help ? <p className="mb-3 max-w-[70ch]">{help}</p> : <div className="mb-3" />}{children}</section>;
export function Tabs({ items, here, label }: { items: readonly (readonly [string, string])[]; here: string; label: string }) {
  return <nav aria-label={label} className="mb-6 flex flex-wrap gap-x-1 gap-y-1 border-b-2 border-ink">{items.map(([href, t]) => <Link key={href} href={href} aria-current={href === here ? "page" : undefined} className={`inline-flex min-h-[44px] items-center rounded-t-lg px-3 font-bold no-underline ${href === here ? "bg-ink text-ivory" : "hover:bg-[#f3e8d6]"}`}>{t}</Link>)}</nav>;
}
