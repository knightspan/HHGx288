import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { C, HHMark } from "@/components/art";
export const metadata: Metadata = { title: "Crew tools", robots: { index: false } };
export default function WorkLayout({ children }: { children: React.ReactNode }) { return <div className="admin on-light"><header className="border-b-2 border-ink bg-white"><div className="mx-auto flex max-w-[1100px] items-center gap-5 px-4 py-2 font-bold"><Link href="/work" className="flex items-center gap-2 no-underline"><HHMark className="w-9" h={C.ink} dot={C.ivory} />Crew tools</Link><Link href="/me" className="link ml-auto py-2">My pass</Link></div></header><main id="main" className="mx-auto max-w-[1100px] px-4 py-6">{children}</main></div>; }
