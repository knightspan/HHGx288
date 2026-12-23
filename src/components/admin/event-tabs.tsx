"use client";
import { usePathname } from "next/navigation";
import { Tabs } from "./ui";
export function EventTabs({ items }: { items: readonly (readonly [string, string])[] }) { const p = usePathname(); return <div className="no-print"><Tabs label="Event" items={items} here={p.includes("/edit/") ? items.find(([h]) => h.includes("/edit/"))![0] : p} /></div>; }
