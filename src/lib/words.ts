import type { APPLICATION_STATUSES, REGISTRATION_STATUSES } from "../db/schema";
type W = { short: string; long: string };
export const PLACE_WORDS: Record<(typeof REGISTRATION_STATUSES)[number], W> = {
  pending: { short: "Being checked", long: "An organiser is looking at your RSVP. We will email you." }, confirmed: { short: "You are in", long: "Show your QR code at the door." },
  waitlisted: { short: "On the waitlist", long: "We offer places in order as they open." }, offered: { short: "A place is yours", long: "Say yes before the time runs out." },
  cancelled: { short: "Cancelled", long: "You gave up this place." }, declined: { short: "Not this time", long: "We could not give you a place at this one." },
  checked_in: { short: "Checked in", long: "You made it." }, no_show: { short: "Missed", long: "You had a place and we did not see you." },
};
export const APPLICATION_WORDS: Record<(typeof APPLICATION_STATUSES)[number], W> = {
  draft: { short: "Draft", long: "You have not sent this yet." }, submitted: { short: "Received", long: "We have your application. Two builders will read it." }, in_review: { short: "Being read", long: "Two builders are reading it now." },
  accepted: { short: "Accepted", long: "Confirm your seat before the time runs out." }, waitlisted: { short: "On the waitlist", long: "You are close. If a seat opens, it goes to the best-scored application first." },
  declined: { short: "Not this time", long: "We could not offer you a seat. Please apply again: the next panel starts fresh." }, confirmed: { short: "You are in", long: "Your seat is confirmed. Show your QR code at the door." },
  expired: { short: "Expired", long: "The time to confirm this seat passed, so it moved on." }, withdrawn: { short: "Withdrawn", long: "You withdrew this application." }, checked_in: { short: "Checked in", long: "You made it." },
  no_show: { short: "Missed", long: "You had a seat and we did not see you." }, cancelled: { short: "Cancelled", long: "You gave up this seat." },
};
export const FOOD_WORDS = { veg: "Vegetarian", nonveg: "Non-vegetarian", vegan: "Vegan", jain: "Jain", egg: "Vegetarian with egg" } as const;
