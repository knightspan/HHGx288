import type { Metadata } from "next";
import { TextPage } from "@/components/site/text-page";
export const metadata: Metadata = { title: "Refunds" };
const TEXT = `## What you pay
Meetups and hackathons are free. The hacker house is free with a refundable deposit. We ask for the deposit only after you are accepted. If it is a barrier, tick the box in the application and we waive it.

## When you get it back
- You check in: we refund the full deposit after the event starts.
- You cancel before the event starts: we refund the full deposit.
- We cancel the event: we refund the full deposit.
- Your payment arrives after your seat was released: we refund it in full.
- You do not come and do not tell us: we keep the deposit. It pays for the food and bed that were held for you.

## How long it takes
An organiser approves refunds in a batch, usually within three days of check-in. The money goes back the way you paid. Banks usually take 5 to 7 working days after that.

## If something looks wrong
Your pass page shows whether we have the deposit and whether the refund has been sent. Reply to any email from us with your name and the event, and a person will check it.`;
export default function Refunds() { return <TextPage title="Refunds" intro="The deposit holds your seat. It is not a fee." text={TEXT} draft />; }
