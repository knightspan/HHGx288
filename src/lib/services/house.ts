import { and, eq, gt, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { asActor, asSystem } from "../../db/client";
import { bedAssignments, doublesEntries, events, FOOD_CHOICES, incidentNotes, incidents, logistics, mentorBookings, mentorSlots, openTables, pledges, progressReviews, registrations, rooms, teamMembers, teams } from "../../db/schema";
import { type Actor, hasRole, mustBePerson, mustBeStaff, mustHaveRole } from "../actor";
import { drawPairs } from "../domain/doubles";
import { NotAllowed, UserError } from "../errors";
import { audit } from "./audit";
import { lockEvent } from "./registrations";

const myTeam = (tx: Parameters<Parameters<typeof asSystem>[0]>[0], eventId: string, me: string) =>
  tx.select({ t: teams }).from(teamMembers).innerJoin(teams, eq(teams.id, teamMembers.teamId)).where(and(eq(teamMembers.eventId, eventId), eq(teamMembers.profileId, me))).then((r) => r[0]?.t);

export interface LogisticsInput {
  arrival: Date | null; departure: Date | null; needsBed: boolean; womenOnlyRoom: boolean; roommateRequest: string; food: (typeof FOOD_CHOICES)[number]; tshirt: string;
  allergies: string | null; accessNeeds: string | null; emergencyContact: string | null;
}
export async function saveLogistics(actor: Actor, eventId: string, v: LogisticsInput) {
  const me = mustBePerson(actor);
  await asActor(actor, async (tx) => {
    const [r] = await tx.select().from(registrations).where(and(eq(registrations.eventId, eventId), eq(registrations.profileId, me), inArray(registrations.status, ["confirmed", "checked_in"])));
    if (!r) throw new UserError("Confirm your seat first, then fill in this form.");
    await tx.insert(logistics).values({ eventId, profileId: me, ...v }).onConflictDoUpdate({ target: [logistics.eventId, logistics.profileId], set: { ...v, purgedAt: null, updatedAt: new Date() } });
  });
}

/** What a crew needs when somebody is unwell. Organisers of that event only, and every look is logged. */
export async function emergencyDetails(actor: Actor, eventId: string, profileId: string) {
  mustBeStaff(actor, eventId);
  return asSystem(async (tx) => {
    const [l] = await tx.select({ contact: logistics.emergencyContact, allergies: logistics.allergies, access: logistics.accessNeeds }).from(logistics).where(and(eq(logistics.eventId, eventId), eq(logistics.profileId, profileId)));
    await audit(tx, actor, "emergency.viewed", { eventId, subject: profileId });
    return l ?? null;
  });
}

/** Organisers place people by hand. The database stops a room from being overfilled. */
export async function assignBed(actor: Actor, eventId: string, profileId: string, roomId: string | null) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    if (!roomId) { await tx.delete(bedAssignments).where(and(eq(bedAssignments.eventId, eventId), eq(bedAssignments.profileId, profileId))); }
    else {
      const [room] = await tx.select().from(rooms).where(and(eq(rooms.id, roomId), eq(rooms.eventId, eventId)));
      const [guest] = await tx.select().from(registrations).where(and(eq(registrations.eventId, eventId), eq(registrations.profileId, profileId)));
      if (!room || !guest) throw new NotAllowed();
      const [l] = await tx.select().from(logistics).where(and(eq(logistics.eventId, eventId), eq(logistics.profileId, profileId)));
      if (l?.womenOnlyRoom && !room.womenOnly) throw new UserError("This person asked for a women-only room, and this room is not one.");
      if (room.womenOnly && !l?.womenOnlyRoom) throw new UserError("This is a women-only room, and this person has not asked for one.");
      try {
        await tx.transaction((s) => s.insert(bedAssignments).values({ eventId, profileId, roomId, assignedBy: actor.profileId }).onConflictDoUpdate({ target: [bedAssignments.eventId, bedAssignments.profileId], set: { roomId, assignedBy: actor.profileId } }));
      } catch (e) { if (String((e as { cause?: unknown }).cause ?? e).includes("room_full")) throw new UserError(`${room.name} is full.`); throw e; }
    }
    await audit(tx, actor, "bed.assigned", { eventId, subject: profileId, detail: { roomId } });
  });
}

export async function savePledge(actor: Actor, eventId: string, body: string) {
  const me = mustBePerson(actor);
  const team = await asSystem((tx) => myTeam(tx, eventId, me));
  if (!team) throw new UserError("Pledges are made by teams. Create one first, even if you are solo.");
  await asActor(actor, (tx) => tx.insert(pledges).values({ eventId, teamId: team.id, body }).onConflictDoUpdate({ target: pledges.teamId, set: { body } }));
}
export async function saveProgress(actor: Actor, eventId: string, v: { teamId: string; checkpoint: number; status: "red" | "amber" | "green"; blocker: string; note: string }) {
  mustHaveRole(actor, eventId, "mentor");
  await asActor(actor, async (tx) => {
    const [t] = await tx.select().from(teams).where(and(eq(teams.id, v.teamId), eq(teams.eventId, eventId)));
    if (!t) throw new NotAllowed();
    const set = { ...v, eventId, mentorId: actor.profileId, updatedAt: new Date() };
    await tx.insert(progressReviews).values(set).onConflictDoUpdate({ target: [progressReviews.teamId, progressReviews.checkpoint], set });
  });
}

export async function bookMentor(actor: Actor, eventId: string, slotId: string, question: string) {
  const me = mustBePerson(actor);
  await asSystem(async (tx) => {
    await lockEvent(tx, eventId);
    const team = await myTeam(tx, eventId, me);
    if (!team) throw new UserError("Mentor slots are booked by teams. Create one first, even if you are solo.");
    const [slot] = await tx.select().from(mentorSlots).where(and(eq(mentorSlots.id, slotId), eq(mentorSlots.eventId, eventId), gt(mentorSlots.startsAt, sql`now()`)));
    if (!slot) throw new UserError("That slot has already started.");
    const [mine] = await tx.select().from(mentorBookings).where(and(eq(mentorBookings.teamId, team.id), eq(mentorBookings.status, "active")));
    if (mine) throw new UserError("Your team already has a booking. Use it or cancel it, then book the next one.");
    const [taken] = await tx.select().from(mentorBookings).where(and(eq(mentorBookings.slotId, slotId), ne(mentorBookings.status, "cancelled")));
    if (taken) throw new UserError("Another team has just taken that slot.");
    await tx.insert(mentorBookings).values({ eventId, slotId, teamId: team.id, question });
  });
}
export async function closeBooking(actor: Actor, eventId: string, bookingId: string, status: "done" | "cancelled") {
  const me = mustBePerson(actor);
  await asSystem(async (tx) => {
    const team = await myTeam(tx, eventId, me);
    const [b] = await tx.select().from(mentorBookings).where(and(eq(mentorBookings.id, bookingId), eq(mentorBookings.eventId, eventId)));
    if (!b || (b.teamId !== team?.id && !hasRole(actor, eventId, "mentor", "organiser") && !actor.isAdmin)) throw new NotAllowed();
    await tx.update(mentorBookings).set({ status }).where(eq(mentorBookings.id, bookingId));
  });
}
/** A booking ends by itself when its 20 minutes are over, so a team is never stuck behind an old one. */
export const finishBookings = () => asSystem((tx) => tx.execute(sql`update mentor_bookings b set status = 'done' from mentor_slots s where s.id = b.slot_id and b.status = 'active' and s.starts_at < now() - interval '20 minutes'`));

/* ---- Doubles hour ---- */
export async function toggleDoubles(actor: Actor, eventId: string, join: boolean) {
  const me = mustBePerson(actor);
  const [started] = await asSystem((tx) => tx.select().from(doublesEntries).where(and(eq(doublesEntries.eventId, eventId), isNotNull(doublesEntries.pair))).limit(1));
  if (started) throw new UserError("Pairs are already drawn. Find the organiser at court three.");
  await asActor(actor, async (tx) => {
    if (join) await tx.insert(doublesEntries).values({ eventId, profileId: me }).onConflictDoNothing();
    else await tx.delete(doublesEntries).where(and(eq(doublesEntries.eventId, eventId), eq(doublesEntries.profileId, me)));
  });
}
export async function drawDoubles(actor: Actor, eventId: string) {
  mustBeStaff(actor, eventId);
  await asSystem(async (tx) => {
    const all = await tx.select().from(doublesEntries).where(eq(doublesEntries.eventId, eventId));
    if (all.length < 4) throw new UserError("You need at least four players for a draw.");
    for (const [i, pair] of drawPairs(all).entries()) await tx.update(doublesEntries).set({ pair: i + 1, eliminatedRound: null }).where(inArray(doublesEntries.id, pair.map((p) => p.id)));
    await audit(tx, actor, "doubles.drawn", { eventId, detail: { players: all.length } });
  });
}
export async function doublesResult(actor: Actor, eventId: string, losingPair: number, round: number | null) {
  mustBeStaff(actor, eventId);
  await asSystem((tx) => tx.update(doublesEntries).set({ eliminatedRound: round }).where(and(eq(doublesEntries.eventId, eventId), eq(doublesEntries.pair, losingPair))));
}

/* ---- Open tables ---- */
export async function addTable(actor: Actor, eventId: string, v: { title: string; spot: string; startsAt: Date }) {
  const me = mustBePerson(actor);
  await asActor(actor, async (tx) => {
    const [e] = await tx.select().from(events).where(eq(events.id, eventId));
    const [r] = await tx.select().from(registrations).where(and(eq(registrations.eventId, eventId), eq(registrations.profileId, me), inArray(registrations.status, ["confirmed", "checked_in"])));
    if (!e?.settings.openTables || !r) throw new UserError("You need a confirmed place at this event to host a table.");
    if (v.startsAt < e.startsAt || v.startsAt > e.endsAt) throw new UserError("Pick a time during the event.", "startsAt");
    await tx.insert(openTables).values({ eventId, profileId: me, ...v });
  });
}

/* ---- Safety ---- */
export async function reportIncident(actor: Actor, eventId: string, v: { kind: "help" | "medical" | "conduct" | "facility"; location: string; body: string; contactOk: boolean }) {
  const me = mustBePerson(actor);
  await asActor(actor, (tx) => tx.insert(incidents).values({ eventId, reporterId: me, ...v }));
  /* The log records that a report exists, never what it says. */
  await asSystem((tx) => audit(tx, null, "incident.reported", { eventId, detail: { kind: v.kind } }));
}
export async function handleIncident(actor: Actor, eventId: string, id: string, status: "new" | "handling" | "closed", note: string) {
  if (!hasRole(actor, eventId, "safety")) throw new NotAllowed();
  await asActor(actor, async (tx) => {
    const [i] = await tx.update(incidents).set({ status }).where(and(eq(incidents.id, id), eq(incidents.eventId, eventId))).returning();
    if (!i) throw new NotAllowed();
    await tx.insert(incidentNotes).values({ incidentId: id, authorId: actor.profileId, body: note || `Status changed to ${status}.` });
  });
  await asSystem((tx) => audit(tx, actor, "incident.updated", { eventId, subject: id, detail: { status } }));
}
