import type { Metadata } from "next";
import { unsubscribeAction } from "../actions";
import { PageHero, Section } from "@/components/site/chrome";
import { ActionForm } from "@/components/ui/form";
export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };
export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ p?: string; s?: string }> }) {
  const q = await searchParams;
  return <><PageHero title="Stop event news" intro="One tap. Emails about a place you hold still arrive, because you need those." /><main id="main"><Section tone="ivory" tight>
    <ActionForm action={unsubscribeAction} submit="Unsubscribe me" fields={[{ name: "p", label: "", type: "hidden", defaultValue: q.p ?? "" }, { name: "s", label: "", type: "hidden", defaultValue: q.s ?? "" }]} /></Section></main></>;
}
