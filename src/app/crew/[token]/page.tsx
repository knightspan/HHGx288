import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { openCrewAction } from "../../(site)/actions";
import { Notice, Page, PageHero, Section, SiteFooter } from "@/components/site/chrome";
import { ActionForm } from "@/components/ui/form";
import { peekCrewLink } from "@/lib/services/access";
export const metadata: Metadata = { title: "Helper link", robots: { index: false, follow: false } };

const CAN: Record<string, string> = {
  volunteer: "You can check people in, mark meals and pick shifts. You see names and tickets. You do not see phone numbers, allergies or incident reports.",
  reviewer: "You can score the applications assigned to you. Names, emails, cities and photos stay hidden.",
  judge: "You can score the projects assigned to you and declare conflicts.", mentor: "You can see teams, record progress reviews and run your bookings.", safety: "You can read and handle incident reports for this event.",
};
export default async function Crew({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, link = await peekCrewLink(token);
  return <Page><PageHero title={link ? `Hello, ${link.name.split(" ")[0] || "crew"}` : "This link has closed"} intro={link ? `You are helping at ${link.title} as ${link.role === "safety" ? "a safety contact" : `a ${link.role}`}.` : "Helper links stop working two days after the event, or when an organiser withdraws them."} />
    <main id="main"><Section tone="ivory" tight><div className="flex max-w-[680px] flex-col gap-7">
      {link ? <><Notice>{CAN[link.role ?? ""]}</Notice><ActionForm action={openCrewAction} submit="Start helping" fields={[{ name: "token", label: "", type: "hidden", defaultValue: token }]} /><p>This link is yours alone, so please do not forward it. It works on this device until two days after the event.</p></>
        : <p>Ask the organiser for a new one, or <Link className="link" href="/signin">sign in</Link>.</p>}</div></Section></main><SiteFooter /></Page>;
}
