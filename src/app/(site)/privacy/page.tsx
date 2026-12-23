import type { Metadata } from "next";
import { TextPage } from "@/components/site/text-page";
export const metadata: Metadata = { title: "Privacy notice" };
const TEXT = `## Who is responsible
Hacker House Gurgaon decides how your details are used. [Legal name, address and contact of the organising entity to be added before launch.]

## What we ask for and why
- Name and email: to give you a place, a ticket and a private link to it.
- Phone: for urgent changes on the day. Meetups and hackathons only.
- City: to know how far people travel, and to plan beds.
- What you are building: for your name tag.
- Your build link and answers, for the hacker house: to choose fifty people. Reviewers do not see your name, email or city.
- Travel, bed and food choices: to plan rooms and meals.
- Allergies, access needs and an emergency contact: to keep you safe. Giving these is your choice.
- Deposit payments: Razorpay handles them. We never see or store your card, bank or UPI details. We keep the order number, the amount and whether it was refunded.

## Who sees it
- Volunteers at the door see your name, ticket type and whether you have checked in.
- Reviewers see your build and your answers, without your identity.
- Organisers of the event you joined see the rest.
- Incident reports go to the named safety contacts of that event and nobody else.
- Partners get nothing, unless you tick a box with that partner's name on it. You can take that back at any time.

## Who helps us run this
Supabase (database and files), Vercel (website), Resend (email), Razorpay (payments), Cloudflare (bot protection) and Sentry (error reports). Some of them store or process data outside India.

## How long we keep it
- Allergies, access needs and emergency contacts: deleted 30 days after the event ends.
- The guest list saved on a door phone: deleted from the phone when the event ends.
- Applications, tickets and projects: until you delete your account. [Fixed period to be agreed.]
- Payment and refund records: as long as tax and accounting law requires.

## Your choices
From your pass page you can see and correct your details, download everything we hold about you, turn off event news, hide your public page and delete your account. You can also withdraw any consent there. Withdrawing does not undo what we did before, and we cannot give you a place without a name and an email.

## Complaints
Write to us first. [Name and contact of the grievance officer to be added.] If we do not resolve it, you can complain to the Data Protection Board of India once it accepts complaints.

## People under 18
Overnight events are for people aged 18 or over. For daytime events we need a consent form signed by a parent or guardian, on paper. We record only that we received it.

## Cookies
One cookie keeps your pass open on this device. We use no advertising or tracking cookies. The bot check may set one of its own.`;
export default function Privacy() { return <TextPage title="Privacy notice" intro="What we ask for, why, who sees it and when it goes." text={TEXT} draft />; }
