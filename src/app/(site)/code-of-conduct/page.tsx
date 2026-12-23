import type { Metadata } from "next";
import { TextPage } from "@/components/site/text-page";
import { UserLink } from "@/components/site/chrome";
export const metadata: Metadata = { title: "Code of conduct", description: "How we treat each other, and exactly what happens when somebody does not." };
const TEXT = `## The short version
Be kind. Be useful. Leave people alone when they want to be left alone. This applies to everyone in the building: builders, organisers, volunteers, mentors, judges, partners and venue staff.

## What we expect
- Ask before you touch a person, their laptop, their hardware or their food.
- Ask before you photograph somebody, and accept a no the first time.
- Give credit. Say what you built, what you borrowed and what an AI tool wrote.
- Look after people who are new, tired or on their own.

## Four small habits
We borrowed these from the Recurse Center. They are not crimes. They are easy mistakes, and anyone can point one out in a sentence. Say sorry, stop, move on.
- No feigned surprise. "You have never used Git?" helps nobody.
- No "well, actually". Skip corrections that do not change the point.
- No back-seat driving. If you want to help, sit down and help properly.
- No subtle put-downs of any group of people, even as a joke.

## What we do not accept
Harassment of any kind. That includes unwanted sexual attention, slurs, threats, stalking, following somebody after they asked you to stop, filming people without consent, and making comments about a person's gender, caste, religion, region, language, body, disability, age, sexuality or background. It also includes damaging somebody's work, stealing, and pressuring anyone to drink, stay awake or stay longer than they want to.

## Overnight events
- Everyone is 18 or over.
- Quiet hours are real. Sleep rooms are for sleeping.
- Women-only rooms are available, and nobody else goes in.
- At least two awake crew members and one safety contact are on duty all night.`;
const REPORT = `If somebody is in danger, call 112 first.

At an event, press "Get help" on the live page, or speak to any organiser. Reports from the live page go only to the named safety contacts for that event. Volunteers, judges and partners cannot open them. You can report something that happened to you or something you saw. You do not need proof.

## What happens after a report
- A safety contact finds you, somewhere private, as soon as they can. They ask what you need to feel safe right now.
- They write down what you tell them, in your words, and add a note each time something happens.
- A safety contact who is part of the report steps aside.
- They speak to the other person separately. You will never be asked to face them.
- They decide, and they tell you what they decided. That may be a warning, leaving the event, a ban from future events, or help with going to the police if you want that.
- Nobody is named in public. If the room needs to know something, we say what we did, not who was involved.

## If you are asked to stop
Stop. You can ask why later. Organisers may ask anyone to leave without a refund of their deposit if they have harmed somebody.`;
export default function Conduct() {
  return <TextPage title="Code of conduct" intro="How we treat each other, and exactly what happens when somebody does not." text={TEXT}><div id="report" className="mt-12 max-w-[40em] border-t-[5px] border-ink pt-8"><h2 className="h2-s mb-5">How to report</h2><div className="prose-hh">{REPORT.split("\n\n").map((b, i) => b.startsWith("## ") ? <div key={i}><h3>{b.split("\n")[0]!.slice(3)}</h3>{b.includes("\n- ") ? <ul>{b.split("\n").slice(1).map((l) => <li key={l}>{l.slice(2)}</li>)}</ul> : <p>{b.split("\n").slice(1).join(" ")}</p>}</div> : <p key={i}>{b}</p>)}</div></div>
    <p className="mt-10 max-w-[40em] text-[17px]">With thanks to the <UserLink href="https://www.recurse.com/social-rules">Recurse Center social rules</UserLink> and the <UserLink href="https://us.pycon.org/2018/about/code-of-conduct/staff-procedure/">PyCon staff procedure for incidents</UserLink>, which shaped this page. Neither organisation is connected with us.</p></TextPage>;
}
