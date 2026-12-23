import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { C, HHMark } from "@/components/art";
import { isAdmin } from "@/lib/actor";
import { requireStaffPage } from "@/lib/server";
export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin | Hacker House Gurgaon" }, robots: { index: false } };
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const a = await requireStaffPage(null);
  return <div className="admin on-light"><a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a><header className="no-print border-b-2 border-ink bg-white"><div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-5 px-4 py-1 font-bold"><Link href="/admin" className="flex items-center gap-2 py-1 no-underline"><HHMark className="w-9" h={C.ink} dot={C.ivory} />Admin</Link><nav aria-label="Admin" className="flex flex-wrap gap-x-4">{[["/admin", "Overview"], ["/admin/people", "People"], ["/admin/partners", "Partners"], ["/admin/email", "Email"], ["/admin/exports", "Exports"], ["/admin/audit", "Log"]].map(([h, t]) => <Link key={h} href={h!} className="py-2.5 hover:underline">{t}</Link>)}</nav><span className="ml-auto text-[14px]">{a.name}, {isAdmin(a) ? "admin" : "organiser"}</span><Link href="/" className="py-2.5 hover:underline">Site</Link></div></header><main id="main" className="mx-auto max-w-[1320px] px-4 py-6">{children}</main></div>;
}
