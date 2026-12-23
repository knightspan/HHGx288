import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { C, CrownPanel, Truck } from "@/components/art";
import { PageHero, Section } from "@/components/site/chrome";
export const metadata: Metadata = { title: "About", description: "Why we put fifty builders in a Gurgaon basement for a weekend." };
export default function About() {
  return <><PageHero title="Why a truck?" intro="Because it goes everywhere, it is painted by hand, and it asks you to use the horn." /><main id="main">
    <Section tone="marigold"><p className="display max-w-[20em] text-[clamp(34px,4.6vw,66px)] leading-[1.08]">India has extraordinary builders in cities that rarely meet each other. We think one good weekend can fix a little of that.</p><div className="mt-12 grid gap-x-16 gap-y-6 text-[21px] md:grid-cols-2"><p>Hacker House Gurgaon is a small series of events at Two88, a pickleball lounge in Sector 45. A meetup to find each other. A one-day hackathon to build together. A forty-eight-hour house to finish something.</p><p>We keep the room small on purpose. Fifty is enough to find your people and few enough to learn every name.</p></div></Section>
    <Section tone="rose"><h2 className="h2 mb-12">What we promise</h2><div className="grid gap-x-7 gap-y-9 lg:grid-cols-3"><CrownPanel title="We read builds." bg={C.vermilion} accent={C.marigold}><p>No college, no CV, no follower count. Two builders read every house application without seeing who sent it.</p></CrownPanel><CrownPanel title="You own it." bg={C.night} accent={C.aqua}><p>No equity, no rights taken by the hosts or the partners. What you make here is yours.</p></CrownPanel><CrownPanel title="We tell you why." bg={C.peacock} accent={C.marigold}><p>The rubric is public, the schedule is honest, and you get an answer whether it is yes or no.</p></CrownPanel></div><p className="mt-12"><Link className="btn" href="/playbook">See how we run events</Link></p></Section>
    <div className="overflow-hidden bg-night pt-10"><div className="mx-auto max-w-[760px] pb-5"><Truck /></div></div></main></>;
}
