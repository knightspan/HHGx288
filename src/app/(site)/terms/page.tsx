import type { Metadata } from "next";
import { TextPage } from "@/components/site/text-page";
export const metadata: Metadata = { title: "Terms" };
const TEXT = `## Who these terms are between
You and the organisers of Hacker House Gurgaon. [Legal name and address to be added before launch.]

## Your place
- A place is for one named person. Please do not sell it or pass it on. Free it from your pass page and the next person gets it.
- We may check your name at the door.
- If you miss events repeatedly without telling us, we may ask before giving you another place.
- Hacker houses run overnight and are for people aged 18 or over.

## Your work
- You own what you build. We take no equity and no rights. Neither do our partners.
- If you submit a project, you let us show its title, summary, links and screenshots on this site and in posts about the event. Ask us and we will take it down.
- Submit only what you have the right to share, and say what existed before the event.

## Judging
Judges score against the public rubric. Organisers confirm the results. Decisions on results are final, but tell us within a day if you think something went wrong and we will check it.

## Behaviour
The code of conduct applies to everyone. We may ask somebody to leave if they break it.

## Your things
Please look after your equipment. We cannot insure it. [Liability wording to be drafted by a lawyer.]

## Photos
We take photos at events. Tell us at the door if you would rather not be in them and we will give you a marked lanyard.

## Changes and cancellations
We may change the programme. If we cancel an event, we tell everyone by email and refund every deposit in full.

## Law
These terms follow Indian law. [Courts and dispute process to be confirmed.]`;
export default function Terms() { return <TextPage title="Terms" intro="Short, and in plain words." text={TEXT} draft />; }
