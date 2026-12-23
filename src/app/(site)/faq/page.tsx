import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { Faqs, PageHero } from "@/components/site/chrome";
import { HOUSE_FAQS, PITCH } from "@/lib/content";
export const metadata: Metadata = { title: "FAQ", description: "Accounts, costs, deposits, beds, food, teams and pickleball." };
const q = (xs: readonly (readonly [string, string])[]) => xs.map(([question, answer]) => ({ question, answer }));
const SITE: [string, string][] = [["Do I need an account?", "No. You can browse, RSVP and apply without one. The private link in our emails opens your ticket. Sign-in exists for people who want everything in one place, and organisers need it."], ["I lost my email. How do I find my ticket?", "Choose \"Find my pass\" at the top of any page and enter the same email address. We send a new link."], ["Can someone else use my link?", "Anyone who has it can open your pass, so please do not forward it. If you did, sign in from \"Find my pass\" and tell an organiser."], ["What do you do with my details?", "We use them to run the event you signed up for. Partners get nothing unless you tick a box with their name on it. You can download or delete everything from your pass page."]];
export default function Faq() {
  return <><PageHero title="In a pickle? Ask." intro="If your question is not here, reply to any email from us. A person reads it." /><main id="main">{([["Your pass and your details", q(SITE)], ["The meetup", q(PITCH.meetup.faqs)], ["The one-day hackathon", q(PITCH.hackathon.faqs)], ["The hacker house", q(HOUSE_FAQS)]] as const).map(([t, items], i) => <section key={t} className={i % 2 ? "bg-peacock" : "bg-night"}><div className="wrap sec-tight grid gap-x-[72px] gap-y-8 lg:grid-cols-[1fr_1.4fr]"><h2 className="h2-s">{t}</h2><Faqs items={items} /></div></section>)}<section className="bg-marigold on-light text-ink"><div className="wrap sec-tight"><Link className="btn btn-white" href="/events">See the events</Link></div></section></main></>;
}
