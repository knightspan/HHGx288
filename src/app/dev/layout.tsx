import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { devOnly } from "./guard";
export const metadata: Metadata = { title: "Dev tools", robots: { index: false } };
export default function DevLayout({ children }: { children: React.ReactNode }) { devOnly(); return <div className="admin on-light"><div className="mx-auto max-w-[1100px] px-5 py-6"><nav className="mb-6 flex flex-wrap gap-5 font-bold"><strong>Local tools, never in production</strong><Link className="link" href="/dev">People</Link><Link className="link" href="/dev/inbox">Inbox</Link><Link className="link" href="/">Site</Link><Link className="link" href="/admin">Admin</Link></nav><main>{children}</main></div></div>; }
