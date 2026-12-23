import { and, eq } from "drizzle-orm";
import { HOUSE_FAQS, HOUSE_SCHEDULE, PITCH, TRACKS } from "../lib/content";
import { settingsFor } from "../lib/event-settings";
import { addDefaults } from "../lib/services/events-admin";
import { ist } from "../lib/time";
import { asSystem, type Tx } from "./client";
import { crewShifts, events, faqs, meals, sessions, tracks } from "./schema";

const at = (date: string, hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return new Date(ist(`${date}T00:00:00`).getTime() + (h! * 60 + m!) * 60_000); };
const plus = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

async function addShifts(tx: Tx, eventId: string, date: string, rows: readonly (readonly [string, string, string, number, string])[]) {
  await tx.insert(crewShifts).values(rows.map(([title, a, b, people, briefing]) => ({ eventId, title, startsAt: at(date, a), endsAt: at(date, b), people, briefing })));
}

/** The three proposed events from PROMPT.md section 10, all as drafts. Running it again changes nothing. */
export async function seedBase() {
  await asSystem(async (tx) => {
    if ((await tx.select().from(events).where(eq(events.slug, "hacker-house-march-2027"))).length) return;
    const [meetup] = await tx.insert(events).values({
      slug: "builder-meetup-january-2027", type: "meetup", title: "Builder meetup", tagline: PITCH.meetup.tagline, pitch: PITCH.meetup.pitch,
      startsAt: ist("2027-01-30T16:00:00"), endsAt: ist("2027-01-30T19:00:00"), capacity: 50, settings: settingsFor("meetup"),
    }).returning();
    const [hack] = await tx.insert(events).values({
      slug: "one-day-hackathon-february-2027", type: "hackathon", title: "One-day hackathon", tagline: PITCH.hackathon.tagline, pitch: PITCH.hackathon.pitch,
      startsAt: ist("2027-02-20T09:00:00"), endsAt: ist("2027-02-20T21:00:00"), submissionsCloseAt: ist("2027-02-20T18:30:00"), capacity: 50, settings: settingsFor("hackathon"),
    }).returning();
    const [house] = await tx.insert(events).values({
      slug: "hacker-house-march-2027", type: "house", title: "Hacker House Gurgaon", tagline: PITCH.house.tagline, pitch: PITCH.house.pitch,
      startsAt: ist("2027-03-12T18:00:00"), endsAt: ist("2027-03-14T18:00:00"), applyOpensAt: ist("2027-01-30T00:00:00"), applyClosesAt: ist("2027-02-21T23:59:59"),
      submissionsCloseAt: ist("2027-03-14T11:00:00"), capacity: 50, depositPaise: 50_000, settings: settingsFor("house"),
    }).returning();
    for (const e of [meetup!, hack!, house!]) await addDefaults(tx, e.id, e.type);
    for (const e of [hack!, house!]) await tx.insert(tracks).values(TRACKS.map(([name, description], sort) => ({ eventId: e.id, name, description, sort })));
    for (const [e, p, date] of [[meetup!, PITCH.meetup, "2027-01-30"], [hack!, PITCH.hackathon, "2027-02-20"]] as const) {
      await tx.insert(sessions).values(p.sessions.map(([a, b, title, description, room]) => ({ eventId: e.id, title, description, room: room || null, startsAt: at(date, a), endsAt: at(date, b) })));
      await tx.insert(faqs).values(p.faqs.map(([question, answer], sort) => ({ eventId: e.id, question, answer, sort })));
      await addShifts(tx, e.id, date, p.shifts);
    }
    await tx.insert(sessions).values(HOUSE_SCHEDULE.flatMap((d) => d.items.map(([t, title]) => ({ eventId: house!.id, title, startsAt: at(plus("2027-03-12", d.offset), t) }))));
    await tx.insert(faqs).values(HOUSE_FAQS.map(([question, answer], sort) => ({ eventId: house!.id, question, answer, sort })));
    await addShifts(tx, house!.id, "2027-03-12", PITCH.house.shifts);
    await tx.insert(meals).values([
      [hack!.id, "2027-02-20", "09:00", "Breakfast"], [hack!.id, "2027-02-20", "12:30", "Lunch"], [hack!.id, "2027-02-20", "19:50", "Dinner"],
      [house!.id, "2027-03-12", "18:30", "Friday dinner"], [house!.id, "2027-03-13", "08:30", "Saturday breakfast"], [house!.id, "2027-03-13", "13:00", "Saturday lunch"], [house!.id, "2027-03-13", "20:00", "Saturday dinner"],
      [house!.id, "2027-03-14", "08:30", "Sunday breakfast"], [house!.id, "2027-03-14", "13:00", "Sunday lunch"],
    ].map(([eventId, date, t, name]) => ({ eventId: eventId!, name: name!, servedAt: at(date!, t!) })));
  });
}
export const eventBySlug = (tx: Tx, slug: string) => tx.select().from(events).where(and(eq(events.slug, slug))).then((r) => r[0]!);
