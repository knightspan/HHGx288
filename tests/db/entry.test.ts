import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { asSystem } from "@/db/client";
import { checkInConflicts, checkIns, demoProposals, emailLog, registrations, tickets, waitlistOffers } from "@/db/schema";
import { actorFromSession, finishLogin, openPass, requestLogin } from "@/lib/services/access";
import { closeAttendance, doorData, syncScans } from "@/lib/services/checkin";
import { answerOffer, cancelPlace, expireOffers, pickDemo, rsvp } from "@/lib/services/registrations";
import { sendReminders } from "@/lib/services/jobs";
import { makeEvent, person, regOf, rsvpAs, rsvpInput, VISITOR } from "./helpers";

const count = (eventId: string, status: string) => asSystem((tx) => tx.select().from(registrations).where(sql`${registrations.eventId} = ${eventId} and ${registrations.status} = ${status}`)).then((r) => r.length);
const lastEmail = async (template: string, to: string) => (await asSystem((tx) => tx.select().from(emailLog).where(sql`${emailLog.template} = ${template} and ${emailLog.toEmail} = ${to}`).orderBy(sql`${emailLog.createdAt} desc`)))[0];
const tokenIn = (url: string) => /\/p\/([\w-]+)/.exec(url)![1]!;

describe("capacity", () => {
  it("gives the last place to exactly one of many people asking at once", async () => {
    const e = await makeEvent("meetup", { capacity: 1 });
    const results = await Promise.all(Array.from({ length: 12 }, () => rsvp(VISITOR, rsvpInput(e.id))));
    expect(results.filter((r) => r.outcome === "confirmed")).toHaveLength(1);
    expect(results.filter((r) => r.outcome === "waitlisted")).toHaveLength(11);
    expect(await count(e.id, "confirmed")).toBe(1);
  });
  it("refuses RSVPs once the event is closed", async () => {
    const e = await makeEvent("meetup", { status: "closed" });
    await expect(rsvp(VISITOR, rsvpInput(e.id))).rejects.toThrow("closed");
  });
});

describe("waitlist", () => {
  it("offers a freed place, expires it, and moves to the next person", async () => {
    const e = await makeEvent("meetup", { capacity: 1 });
    const [a, b, c] = [await person("A"), await person("B"), await person("C")];
    for (const x of [a, b, c]) await rsvpAs(x!, e.id);
    await cancelPlace(a!, e.id);
    expect((await regOf(e.id, b!))!.status).toBe("offered");
    expect((await regOf(e.id, c!))!.status).toBe("waitlisted");
    const [offer] = await asSystem((tx) => tx.select().from(waitlistOffers).where(eq(waitlistOffers.eventId, e.id)));
    expect(Math.round((offer!.expiresAt.getTime() - Date.now()) / 3_600_000)).toBe(24);
    await expireOffers(new Date(Date.now() + 25 * 3_600_000));
    expect((await regOf(e.id, b!))!.status).toBe("cancelled");
    expect((await regOf(e.id, c!))!.status).toBe("offered");
    await expect(answerOffer(b!, e.id, true)).rejects.toThrow("no open offer");
    await answerOffer(c!, e.id, true);
    expect((await regOf(e.id, c!))!.status).toBe("confirmed");
  });
  it("does not let a newcomer jump the queue while an offer is open", async () => {
    const e = await makeEvent("meetup", { capacity: 1 });
    const [a, b, d] = [await person("A"), await person("B"), await person("D")];
    await rsvpAs(a!, e.id); await rsvpAs(b!, e.id); await cancelPlace(a!, e.id); await rsvpAs(d!, e.id);
    expect((await regOf(e.id, d!))!.status).toBe("waitlisted");
  });
});

describe("no-shows", () => {
  it("holds the next RSVP for approval after repeated no-shows", async () => {
    const p = await person("Ghost");
    for (let i = 0; i < 2; i++) { const e = await makeEvent("meetup"); await rsvpAs(p, e.id); await closeAttendance(e.id); }
    const e = await makeEvent("meetup");
    expect((await rsvpAs(p, e.id)).outcome).toBe("pending");
  });
});

describe("demo slots", () => {
  it("emails the person picked, and names whoever lost the slot", async () => {
    const e = await makeEvent("meetup", { capacity: 2 }), org = await person("Org", { roles: [[e.id, "organiser"]] });
    const make = async (name: string) => { const p = await person(name); await rsvp(p, rsvpInput(e.id, { name, email: p.email!, demo: { title: `${name}'s demo`, summary: "It runs." } })); return { p, id: (await asSystem((tx) => tx.select().from(demoProposals).where(eq(demoProposals.profileId, p.profileId!))))[0]!.id }; };
    const a = await make("First"), b = await make("Second"), late = await make("Late");
    expect(await pickDemo(org, e.id, a.id, 1)).toBeNull();
    expect((await lastEmail("demo_picked", a.p.email!))!.body).toContain("slot 1");
    expect(await pickDemo(org, e.id, b.id, 1)).toBe("First");
    expect(await lastEmail("demo_picked", b.p.email!)).toBeDefined();
    await expect(pickDemo(org, e.id, late.id, 2)).rejects.toThrow("do not have a place");
    await expect(pickDemo(a.p, e.id, a.id, 2)).rejects.toThrow();
  });
});

describe("guest access without an account", () => {
  it("gives a new guest a session, and an existing person only an email", async () => {
    const e = await makeEvent("meetup", { capacity: 10 });
    const first = await rsvp(VISITOR, rsvpInput(e.id, { email: "dev@example.com" }));
    const guest = await actorFromSession(first.session!);
    expect(guest).toMatchObject({ mode: "guest", verified: false, roles: [] });
    const other = await makeEvent("meetup", { capacity: 10 });
    const second = await rsvp(VISITOR, rsvpInput(other.id, { email: "DEV@example.com" }));
    expect(second).toEqual({ outcome: "check_email", session: null });
    /* Somebody else may have typed the address first, so that unproven session is closed. */
    expect((await actorFromSession(first.session!)).profileId).toBeNull();
    const mail = await lastEmail("rsvp_confirmed", "dev@example.com");
    const opened = await actorFromSession((await openPass(tokenIn(mail!.actionUrl!)))!);
    expect(opened).toMatchObject({ mode: "guest", verified: true, profileId: guest.profileId });
  });
  it("never gives a guest the powers of the same person's account", async () => {
    const e = await makeEvent("meetup", { capacity: 10 });
    const boss = await person("Boss", { admin: true, roles: [[e.id, "organiser"]] });
    await rsvpAs(boss, e.id);
    const mail = await lastEmail("rsvp_confirmed", boss.email!);
    const viaLink = await actorFromSession((await openPass(tokenIn(mail!.actionUrl!)))!);
    expect(viaLink).toMatchObject({ mode: "guest", isAdmin: false, roles: [] });
  });
  it("lets a sign-in link work once", async () => {
    await requestLogin("once@example.com", "/me");
    const url = new URL((await lastEmail("sign_in", "once@example.com"))!.actionUrl!);
    const token = url.searchParams.get("token")!;
    expect(await finishLogin(token)).toBeTruthy();
    expect(await finishLogin(token)).toBeNull();
  });
});

describe("check-in", () => {
  it("syncs an offline queue without duplicates and flags a second phone", async () => {
    const e = await makeEvent("meetup", { capacity: 5, status: "open" });
    const [a, b] = [await person("A"), await person("B")];
    await rsvpAs(a!, e.id); await rsvpAs(b!, e.id);
    const vol = await person("Vol", { roles: [[e.id, "volunteer"]] });
    const list = (await doorData(vol, e.id)).people;
    expect(Object.keys(list[0]!).sort()).toEqual(["checkedInAt", "codeHash", "kind", "name", "ticketId"]);
    const queue = list.map((p) => ({ clientId: crypto.randomUUID(), codeHash: p.codeHash, at: new Date().toISOString(), device: "door-1" }));
    expect((await syncScans(vol, e.id, queue)).map((r) => r.result)).toEqual(["ok", "ok"]);
    expect((await syncScans(vol, e.id, queue)).map((r) => r.result)).toEqual(["repeat", "repeat"]);
    const again = await syncScans(vol, e.id, [{ ...queue[0]!, clientId: crypto.randomUUID(), device: "door-2" }, { ...queue[0]!, clientId: crypto.randomUUID(), codeHash: "nope" }]);
    expect(again.map((r) => r.result)).toEqual(["already", "unknown"]);
    const rows = await asSystem((tx) => tx.select().from(checkIns).where(eq(checkIns.eventId, e.id)));
    expect(rows).toHaveLength(2);
    expect(await asSystem((tx) => tx.select().from(checkInConflicts).where(eq(checkInConflicts.eventId, e.id)))).toHaveLength(2);
    expect((await regOf(e.id, a!))!.status).toBe("checked_in");
  });
  it("survives the same queue arriving twice at the same moment", async () => {
    const e = await makeEvent("meetup", { capacity: 5 });
    const a = await person("A"); await rsvpAs(a, e.id);
    const vol = await person("Vol", { roles: [[e.id, "volunteer"]] });
    const [p] = (await doorData(vol, e.id)).people;
    const q = [{ clientId: crypto.randomUUID(), codeHash: p!.codeHash, at: new Date().toISOString() }];
    const both = (await Promise.all([syncScans(vol, e.id, q), syncScans(vol, e.id, q)])).flat().map((r) => r.result).sort();
    expect(both).toEqual(["ok", "repeat"]);
  });
  it("empties the list when the event ends, and refuses strangers", async () => {
    const e = await makeEvent("meetup", { status: "ended" });
    const vol = await person("Vol", { roles: [[e.id, "volunteer"]] });
    expect((await doorData(vol, e.id)).people).toEqual([]);
    await expect(doorData(await person("Nobody"), e.id)).rejects.toThrow();
  });
  it("cancelling voids the ticket", async () => {
    const e = await makeEvent("meetup"); const a = await person("A"); await rsvpAs(a, e.id); await cancelPlace(a, e.id);
    const [t] = await asSystem((tx) => tx.select().from(tickets).where(eq(tickets.eventId, e.id)));
    expect(t!.voidedAt).toBeTruthy();
  });
});

describe("reminders", () => {
  it("go once, however often the job runs", async () => {
    const e = await makeEvent("meetup", { startsAt: new Date(Date.now() + 48 * 3_600_000), endsAt: new Date(Date.now() + 51 * 3_600_000) });
    const a = await person("A"); await rsvpAs(a, e.id);
    await asSystem((tx) => tx.update(registrations).set({ createdAt: new Date(Date.now() - 5 * 86_400_000) }).where(eq(registrations.eventId, e.id)));
    expect(await sendReminders()).toBe(1);
    expect(await sendReminders()).toBe(0);
  });
});

