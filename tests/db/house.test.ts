import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { asSystem } from "@/db/client";
import * as s from "@/db/schema";
import { duplicateEvent, mergePeople, setEventStatus, updateEvent } from "@/lib/services/events-admin";
import { assignBed, bookMentor, closeBooking, drawDoubles, emergencyDetails, saveLogistics, savePledge, toggleDoubles } from "@/lib/services/house";
import { afterEvents, tick } from "@/lib/services/jobs";
import { deleteAccount, exportMyData, purgeSensitive, unsubscribe } from "@/lib/services/privacy";
import { hmac } from "@/lib/tokens";
import { createTeam } from "@/lib/services/teams";
import { underLimit } from "@/adapters/rate-limit";
import { makeEvent, person, regOf, rsvpAs } from "./helpers";

const L = { arrival: null, departure: null, needsBed: true, womenOnlyRoom: false, roommateRequest: "", food: "jain" as const, tshirt: "M", allergies: "nuts", accessNeeds: null, emergencyContact: "X" };
const withPlace = async (eventId: string, name: string) => { const p = await person(name); await rsvpAs(p, eventId); return p; };

describe("go or no-go", () => {
  it("keeps a house closed until occupancy is confirmed or an admin overrides in writing", async () => {
    const e = await makeEvent("house", { status: "announced" }); await asSystem((tx) => tx.update(s.goNoGoItems).set({ done: false }).where(eq(s.goNoGoItems.eventId, e.id)));
    const org = await person("Org", { roles: [[e.id, "organiser"]] }), admin = await person("Admin", { admin: true });
    await expect(setEventStatus(org, e.id, "open", "I really want to open it")).rejects.toThrow("occupancy");
    await expect(setEventStatus(admin, e.id, "open", "")).rejects.toThrow("occupancy");
    await setEventStatus(admin, e.id, "open", "Letter from the landlord is on file");
    expect(await asSystem((tx) => tx.select().from(s.auditLog).where(sql`${s.auditLog.action} = 'occupancy.overridden'`))).toHaveLength(1);
  });
});

describe("beds", () => {
  it("respects room size and women-only rooms", async () => {
    const e = await makeEvent("meetup", { capacity: 10 }); const org = await person("Org", { roles: [[e.id, "organiser"]] });
    const [w, m] = await asSystem((tx) => tx.insert(s.rooms).values([{ eventId: e.id, name: "W", beds: 1, womenOnly: true }, { eventId: e.id, name: "M", beds: 1 }]).returning());
    const [a, b, c] = [await withPlace(e.id, "A"), await withPlace(e.id, "B"), await withPlace(e.id, "C")];
    await saveLogistics(a!, e.id, { ...L, womenOnlyRoom: true }); await saveLogistics(b!, e.id, L);
    await expect(assignBed(org, e.id, a!.profileId!, m!.id)).rejects.toThrow("women-only"); await assignBed(org, e.id, a!.profileId!, w!.id);
    await expect(assignBed(org, e.id, b!.profileId!, w!.id)).rejects.toThrow("women-only"); await assignBed(org, e.id, b!.profileId!, m!.id);
    await expect(assignBed(org, e.id, c!.profileId!, m!.id)).rejects.toThrow("full");
  });
});

describe("the weekend", () => {
  it("runs pledges, mentor slots and doubles", async () => {
    const e = await makeEvent("hackathon", { capacity: 10, startsAt: new Date(Date.now() - 3_600_000), endsAt: new Date(Date.now() + 9e7) });
    const org = await person("Org", { roles: [[e.id, "organiser"]] });
    const ps = await Promise.all(["A", "B", "C", "D", "E"].map((n) => withPlace(e.id, n))); await createTeam(ps[0]!, e.id, "One"); await createTeam(ps[1]!, e.id, "Two");
    await expect(savePledge(ps[2]!, e.id, "I will ship a thing")).rejects.toThrow("teams"); await savePledge(ps[0]!, e.id, "We will ship a line judge");
    const at = (m: number) => new Date(Date.now() + m * 60_000);
    const [x, y] = await asSystem((tx) => tx.insert(s.mentorSlots).values([{ eventId: e.id, mentorName: "M", startsAt: at(30) }, { eventId: e.id, mentorName: "M", startsAt: at(50) }]).returning());
    const race = await Promise.allSettled([bookMentor(ps[0]!, e.id, x!.id, ""), bookMentor(ps[1]!, e.id, x!.id, "")]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const winner = race[0]!.status === "fulfilled" ? ps[0]! : ps[1]!;
    await expect(bookMentor(winner, e.id, y!.id, "")).rejects.toThrow("already has a booking");
    const [b] = await asSystem((tx) => tx.select().from(s.mentorBookings)); await closeBooking(winner, e.id, b!.id, "cancelled"); await bookMentor(winner, e.id, y!.id, "");
    for (const p of ps) await toggleDoubles(p, e.id, true); await drawDoubles(org, e.id);
    const d = await asSystem((tx) => tx.select().from(s.doublesEntries).where(eq(s.doublesEntries.eventId, e.id)));
    expect(new Set(d.map((r) => r.pair)).size).toBe(2); await expect(toggleDoubles(ps[0]!, e.id, false)).rejects.toThrow("drawn");
  });
});

describe("after the event", () => {
  it("duplicates the programme with shifted dates and none of the people", async () => {
    const e = await makeEvent("meetup", { capacity: 10 }); const org = await person("Org", { roles: [[e.id, "organiser"]] }); await withPlace(e.id, "A");
    await asSystem((tx) => tx.insert(s.sessions).values({ eventId: e.id, title: "Doors", startsAt: e.startsAt }));
    const start = new Date(e.startsAt.getTime() + 28 * 86_400_000); const copy = await duplicateEvent(org, e.id, start, "February meetup");
    expect(copy).toMatchObject({ status: "draft", title: "February meetup" }); expect(copy.endsAt.getTime() - copy.startsAt.getTime()).toBe(e.endsAt.getTime() - e.startsAt.getTime());
    expect((await asSystem((tx) => tx.select().from(s.sessions).where(eq(s.sessions.eventId, copy.id))))[0]!.startsAt).toEqual(start);
    expect(await asSystem((tx) => tx.select().from(s.registrations).where(eq(s.registrations.eventId, copy.id)))).toEqual([]);
  });
  it("sends one certificate and one feedback form to people who came", async () => {
    const e = await makeEvent("meetup", { capacity: 5, status: "ended", endsAt: new Date(Date.now() - 3_600_000), startsAt: new Date(Date.now() - 9e6) }); const p = await person("Came");
    await asSystem((tx) => tx.insert(s.registrations).values({ eventId: e.id, profileId: p.profileId!, status: "checked_in" }));
    expect(await afterEvents()).toBe(1); expect(await afterEvents()).toBe(0);
    expect(await asSystem((tx) => tx.select().from(s.certificates).where(eq(s.certificates.eventId, e.id)))).toHaveLength(1);
  });
  it("merges two records of one person", async () => {
    const e = await makeEvent("meetup", { capacity: 5 }); const [a, b] = [await person("Dev"), await withPlace(e.id, "Dev again")];
    await mergePeople(await person("Admin", { admin: true }), a!.profileId!, b!.profileId!);
    expect((await regOf(e.id, a!))!.status).toBe("confirmed");
  });
  it("changes settings without code", async () => {
    const e = await makeEvent("meetup"); const org = await person("Org", { roles: [[e.id, "organiser"]] }); await updateEvent(org, e.id, { capacity: 80, settings: { demoSlots: 7 } });
    const [n] = await asSystem((tx) => tx.select().from(s.events).where(eq(s.events.id, e.id))); expect(n).toMatchObject({ capacity: 80, settings: { demoSlots: 7, doubles: true } });
  });
});

describe("privacy", () => {
  it("opens emergency details to that event's organisers only, and logs the look", async () => {
    const e = await makeEvent("meetup"), other = await makeEvent("house"); const p = await withPlace(e.id, "P"); await saveLogistics(p, e.id, { ...L, emergencyContact: "Mum, 98000 00000" });
    const org = await person("Org", { roles: [[e.id, "organiser"]] });
    for (const who of [await person("Vol", { roles: [[e.id, "volunteer"]] }), await person("Safety", { roles: [[e.id, "safety"]] }), await person("Elsewhere", { roles: [[other.id, "organiser"]] })]) await expect(emergencyDetails(who, e.id, p.profileId!)).rejects.toThrow();
    expect((await emergencyDetails(org, e.id, p.profileId!))!.contact).toBe("Mum, 98000 00000");
    expect(await asSystem((tx) => tx.select().from(s.auditLog).where(eq(s.auditLog.action, "emergency.viewed")))).toHaveLength(1);
  });
  it("deletes health and emergency details 30 days after the event", async () => {
    const e = await makeEvent("meetup"); const p = await withPlace(e.id, "P"); await saveLogistics(p, e.id, L);
    await asSystem((tx) => tx.update(s.events).set({ startsAt: new Date(Date.now() - 33 * 86_400_000), endsAt: new Date(Date.now() - 31 * 86_400_000) }).where(eq(s.events.id, e.id)));
    expect(await purgeSensitive()).toBe(1);
    expect((await asSystem((tx) => tx.select().from(s.logistics).where(eq(s.logistics.eventId, e.id))))[0]).toMatchObject({ allergies: null, emergencyContact: null, food: "jain" });
  });
  it("exports, then deletes, one person", async () => {
    const e = await makeEvent("meetup"); const p = await withPlace(e.id, "Leaving"); expect((await exportMyData(p)).registrations).toHaveLength(1);
    await expect(deleteAccount({ ...p, verified: false })).rejects.toThrow("Open the link"); await deleteAccount(p);
    const [row] = await asSystem((tx) => tx.select().from(s.profiles).where(eq(s.profiles.id, p.profileId!))); expect(row).toMatchObject({ name: "Deleted person", phone: null }); expect(row!.email).not.toBe(p.email);
    expect(await regOf(e.id, p)).toBeUndefined();
  });
  it("unsubscribes with a signed link only", async () => {
    const p = await person(); expect(await unsubscribe(p.profileId!, "nope")).toBe(false); expect(await unsubscribe(p.profileId!, hmac(`unsubscribe:${p.profileId}`))).toBe(true);
  });
});
it("rate limits", async () => { const r = []; for (let i = 0; i < 4; i++) r.push(await underLimit("t", "1.2.3.4", 3, 60)); expect(r).toEqual([true, true, true, false]); });
it("runs every scheduled job cleanly, twice", async () => { for (const _ of [1, 2]) { const out = await tick(); expect(Object.values(out).filter((v) => v.startsWith("failed"))).toEqual([]); } });
