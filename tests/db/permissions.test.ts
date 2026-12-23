import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { asActor, asSystem, asVisitor } from "@/db/client";
import * as s from "@/db/schema";
import { actorFromSession, createCrewLink, openCrewLink, revokeRole } from "@/lib/services/access";
import { queueEmail } from "@/lib/services/mail";
import { handleIncident, reportIncident, saveLogistics } from "@/lib/services/house";
import { decide } from "@/lib/services/applications";
import { applyAs, makeEvent, person, rsvpAs } from "./helpers";

const logisticsInput = { arrival: null, departure: null, needsBed: true, womenOnlyRoom: false, roommateRequest: "", food: "veg" as const, tshirt: "M", allergies: "peanuts", accessNeeds: "ramp", emergencyContact: "Mum 98xxxx" };

async function scene() {
  const e = await makeEvent("meetup", { capacity: 20 });
  const guest = await person("Guest"); await rsvpAs(guest, e.id); await saveLogistics(guest, e.id, logisticsInput);
  await reportIncident(guest, e.id, { kind: "conduct", location: "café", body: "private report", contactOk: true });
  return { e, guest };
}

describe("every table", () => {
  it("has row-level security on", async () => {
    const open = await asSystem((tx) => tx.execute(sql`select tablename from pg_tables where schemaname = 'public' and not rowsecurity`));
    expect(open).toEqual([]);
  });
  it("shows a visitor nothing personal", async () => {
    await scene();
    await asVisitor(async (tx) => {
      for (const t of [s.profiles, s.registrations, s.tickets, s.applications, s.logistics, s.payments, s.incidents, s.consents, s.teamMembers, s.feedback, s.auditLog, s.partnerContacts, s.eventPrivate]) expect(await tx.select().from(t as typeof s.profiles)).toEqual([]);
    });
    await expect(asVisitor((tx) => tx.select().from(s.accessTokens))).rejects.toThrow();
  });
  it("hides draft events from everyone but staff", async () => {
    const e = await makeEvent("meetup", { status: "draft" });
    expect(await asVisitor((tx) => tx.select().from(s.events).where(eq(s.events.id, e.id)))).toEqual([]);
    const org = await person("Org", { roles: [[e.id, "organiser"]] });
    expect(await asActor(org, (tx) => tx.select().from(s.events).where(eq(s.events.id, e.id)))).toHaveLength(1);
  });
});

describe("volunteer", () => {
  it("cannot read allergies, incidents, phone numbers or emails", async () => {
    const { e } = await scene(); const vol = await person("Vol", { roles: [[e.id, "volunteer"]] });
    await asActor(vol, async (tx) => {
      expect(await tx.select().from(s.logistics)).toEqual([]);
      expect(await tx.select().from(s.incidents)).toEqual([]);
      expect((await tx.select().from(s.profiles)).map((p) => p.id)).toEqual([vol.profileId]);
      expect(await tx.select().from(s.registrations)).toEqual([]);
      const door = await tx.execute(sql`select * from app.door_list(${e.id})`);
      expect(Object.keys(door[0]!).sort()).toEqual(["checked_in_at", "code_hash", "kind", "name", "ticket_id"]);
    });
  });
  it("gets an empty door list at an event they do not work", async () => {
    const { e } = await scene(); const other = await makeEvent("meetup"); const vol = await person("Vol", { roles: [[other.id, "volunteer"]] });
    expect(await asActor(vol, (tx) => tx.execute(sql`select * from app.door_list(${e.id})`))).toHaveLength(0);
  });
});

describe("member", () => {
  it("cannot open or change another member's application", async () => {
    const e = await makeEvent("house"); const [a, b] = [await person("A"), await person("B")]; const app = await applyAs(a!, e.id);
    expect(await asActor(b!, (tx) => tx.select().from(s.applications).where(eq(s.applications.id, app.id)))).toEqual([]);
    await expect(asActor(b!, (tx) => tx.update(s.applications).set({ city: "x" }).where(eq(s.applications.id, app.id)))).rejects.toThrow();
    expect(await asActor(a!, (tx) => tx.select().from(s.applications).where(eq(s.applications.id, app.id)))).toHaveLength(1);
  });
  it("cannot make themselves an admin or an organiser", async () => {
    const e = await makeEvent("meetup"); const a = await person("A");
    await expect(asActor(a, (tx) => tx.insert(s.eventRoles).values({ eventId: e.id, profileId: a.profileId!, role: "organiser" }))).rejects.toThrow();
    await expect(asActor(a, (tx) => tx.update(s.profiles).set({ isAdmin: true }).where(eq(s.profiles.id, a.profileId!)))).rejects.toThrow();
    await expect(asActor(a, (tx) => tx.update(s.profiles).set({ noShowCount: 0 }).where(eq(s.profiles.id, a.profileId!)))).rejects.toThrow();
    expect(await asActor(a, (tx) => tx.update(s.profiles).set({ city: "Kochi" }).where(eq(s.profiles.id, a.profileId!)).returning({ c: s.profiles.city }))).toEqual([{ c: "Kochi" }]);
  });
  it("cannot confirm, check in, promote or refund themselves through the database", async () => {
    const e = await makeEvent("house"); const a = await person("A"); await applyAs(a, e.id);
    for (const table of ["applications", "registrations", "tickets", "projects", "payments", "refunds", "doubles_entries", "demo_proposals", "audit_log", "certificates"]) {
      await expect(asActor(a, (tx) => tx.execute(sql`update ${sql.identifier(table)} set id = id`)), table).rejects.toThrow();
    }
  });
});

describe("organiser", () => {
  it("sees their own event's people and nobody else's", async () => {
    const { e, guest } = await scene(); const other = await makeEvent("meetup"); const org = await person("Org", { roles: [[other.id, "organiser"]] });
    expect(await asActor(org, (tx) => tx.select().from(s.registrations).where(eq(s.registrations.eventId, e.id)))).toEqual([]);
    expect(await asActor(org, (tx) => tx.select().from(s.profiles).where(eq(s.profiles.id, guest.profileId!)))).toEqual([]);
    const mine = await person("Org", { roles: [[e.id, "organiser"]] });
    expect((await asActor(mine, (tx) => tx.select().from(s.logistics).where(eq(s.logistics.eventId, e.id))))[0]!.allergies).toBe("peanuts");
  });
  it("cannot act on another event's applications", async () => {
    const e = await makeEvent("house"), other = await makeEvent("house"); const app = await applyAs(await person(), e.id);
    const org = await person("Org", { roles: [[other.id, "organiser"]] });
    await expect(decide(org, e.id, [app.id], "declined")).rejects.toThrow();
    await expect(decide(org, other.id, [app.id], "declined")).rejects.toThrow();
  });
  it("can see that an email went out, but not the private link in it", async () => {
    const { e, guest } = await scene(); const admin = await person("Admin", { admin: true });
    await asSystem((tx) => queueEmail(tx, { template: "sign_in", to: guest.email!, profileId: guest.profileId, eventId: e.id, path: "/secret", vars: {} }));
    expect((await asActor(admin, (tx) => tx.select({ subject: s.emailLog.subject }).from(s.emailLog))).length).toBeGreaterThan(0);
    await expect(asActor(admin, (tx) => tx.select({ url: s.emailLog.actionUrl }).from(s.emailLog))).rejects.toThrow();
  });
});

describe("incidents", () => {
  it("reach only named safety contacts, not organisers or admins", async () => {
    const { e } = await scene();
    const read = async (who: Awaited<ReturnType<typeof person>>) => asActor(who, (tx) => tx.select().from(s.incidents).where(eq(s.incidents.eventId, e.id)));
    expect(await read(await person("Org", { roles: [[e.id, "organiser"]] }))).toEqual([]);
    expect(await read(await person("Admin", { admin: true }))).toEqual([]);
    const safe = await person("Safe", { roles: [[e.id, "safety"]] });
    const [i] = await read(safe); expect(i!.body).toBe("private report");
    await handleIncident(safe, e.id, i!.id, "handling", "Spoke to them");
    expect(await asActor(safe, (tx) => tx.select().from(s.incidentNotes))).toHaveLength(1);
    const log = JSON.stringify(await asSystem((tx) => tx.select().from(s.auditLog).where(eq(s.auditLog.eventId, e.id))));
    expect(log).toContain("incident.updated"); expect(log).not.toContain("private report");
  });
});

describe("crew links", () => {
  it("open one event with one job, and stop when revoked", async () => {
    const e = await makeEvent("meetup"), other = await makeEvent("meetup"); const org = await person("Org", { roles: [[e.id, "organiser"]] });
    const helper = await person("Helper", { admin: true, roles: [[other.id, "organiser"]] });
    const link = await createCrewLink(org, e.id, { name: "Helper", email: helper.email!, role: "volunteer" });
    const session = (await openCrewLink(link))!.session; const crew = await actorFromSession(session);
    expect(crew).toMatchObject({ mode: "crew", crewEventId: e.id, isAdmin: false, roles: [{ eventId: e.id, role: "volunteer" }] });
    /* The same person is an admin when signed in. Through a crew link the database gives them neither power. */
    expect(await asActor(crew, (tx) => tx.select().from(s.auditLog))).toEqual([]);
    expect((await asActor(crew, (tx) => tx.execute(sql`select app.is_admin() a, app.staff(${other.id}) b, app.has_role(${e.id}, 'volunteer') c`)))[0]).toEqual({ a: false, b: false, c: true });
    const [role] = await asSystem((tx) => tx.select().from(s.eventRoles).where(sql`${s.eventRoles.eventId} = ${e.id} and ${s.eventRoles.role} = 'volunteer'`));
    await revokeRole(org, e.id, role!.id);
    expect((await actorFromSession(session)).profileId).toBeNull();
    expect(await openCrewLink(link)).toBeNull();
  });
  it("cannot carry organiser powers", async () => {
    const e = await makeEvent("meetup"); const org = await person("Org", { roles: [[e.id, "organiser"]] });
    await expect(createCrewLink(org, e.id, { name: "X", email: "x@example.com", role: "organiser" })).rejects.toThrow("must sign in");
  });
});

it("keeps the audit log append-only", async () => {
  await scene();
  await expect(asSystem((tx) => tx.delete(s.auditLog))).rejects.toThrow();
});
