import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { asActor, asSystem } from "../../db/client";
import { consents, events, logistics, partners, profiles, registrations, sponsorships } from "../../db/schema";
import { type Actor, isAdmin, mustBeAdmin, mustBeStaff } from "../actor";
import { FOOD_CHOICES } from "../../db/schema";
import { NotAllowed } from "../errors";
import { audit } from "../services/audit";
import { stamp } from "../time";
import { FOOD_LABEL, headcount } from "./kitchen";

/** Lists made for a job somebody has to do. */
export const READY: Record<string, { label: string; help: string }> = {
  guests: { label: "Guest list", help: "Name, contact, city, status and what they are building." },
  kitchen: { label: "Kitchen sheet", help: "Plates per meal and food type. No names." },
  beds: { label: "Arrivals and beds", help: "Private. Arrival, departure, room, food, T-shirt, allergies, access needs and emergency contact." },
  partner_optins: { label: "People who agreed to hear from a partner", help: "Only people who said yes to that partner by name. The only list you may ever send to one." },
};
/* Raw tables. Read through row-level security, so nobody can export what they could not open. */
export const EVENT_RAW = ["sessions", "tracks", "challenges", "event_people", "faqs", "announcements", "registrations", "tickets", "check_ins", "check_in_conflicts", "waitlist_offers", "demo_proposals", "applications", "teams", "team_members", "team_posts", "projects", "pledges", "rubric_criteria", "judge_assignments", "awards", "logistics", "rooms", "bed_assignments", "meals", "meal_checks", "progress_reviews", "mentor_slots", "mentor_bookings", "doubles_entries", "open_tables", "crew_shifts", "go_no_go_items", "payments", "budget_lines", "sponsorships", "feedback", "certificates", "event_roles", "email_log", "audit_log"] as const;
export const GLOBAL_RAW = ["profiles", "profile_skills", "consents", "events", "application_reviews", "application_decisions", "judge_conflicts", "scores", "project_media", "refunds", "crew_shift_claims", "partners", "partner_contacts", "deliverables", "partner_enquiries", "email_templates"] as const;
/* Never offered: access_tokens (login secrets), incidents and their notes (safety contacts only), event_private (Wi-Fi), rate_limits, job_runs, webhook_events. */
const EMAIL_COLUMNS = "id, event_id, profile_id, to_email, template, subject, category, status, send_at, attempts, error, sent_at, created_at";
const HIDDEN = ["code", "code_hash"];

export async function exportRows(a: Actor, table: string, eventId: string | null): Promise<{ name: string; rows: Record<string, unknown>[] }> {
  if (eventId) mustBeStaff(a, eventId); else mustBeAdmin(a);
  const slug = eventId ? (await asSystem((tx) => tx.select({ s: events.slug }).from(events).where(eq(events.id, eventId))))[0]?.s : "all";
  if (!slug) throw new NotAllowed();
  let rows: Record<string, unknown>[];
  if (table in READY) { if (!eventId) throw new NotAllowed(); rows = await ready(table, eventId); }
  else if ((EVENT_RAW as readonly string[]).includes(table) || (isAdmin(a) && (GLOBAL_RAW as readonly string[]).includes(table))) {
    const byEvent = eventId && (EVENT_RAW as readonly string[]).includes(table);
    if (eventId && !byEvent) throw new NotAllowed();
    rows = [...await asActor(a, (tx) => tx.execute<Record<string, unknown>>(sql`select ${sql.raw(table === "email_log" ? EMAIL_COLUMNS : "*")} from ${sql.identifier(table)} ${byEvent ? sql`where event_id = ${eventId}` : sql``}`))].map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !HIDDEN.includes(k))));
  } else throw new NotAllowed();
  await asSystem((tx) => audit(tx, a, "export", { eventId, subject: table, detail: { rows: rows.length } }));
  return { name: `${slug}-${table}`, rows };
}
const when = (d: Date | null) => (d ? stamp(d) : "");
async function ready(table: string, eventId: string): Promise<Record<string, unknown>[]> {
  if (table === "kitchen") return (await headcount(eventId)).meals.map((m) => ({ Meal: m.name, When: stamp(m.servedAt), Plates: m.total, ...Object.fromEntries(FOOD_CHOICES.map((f) => [FOOD_LABEL[f], m.by[f]])), "Not said": m.unknown }));
  return asSystem(async (tx) => {
    if (table === "guests") return (await tx.select({ r: registrations, p: profiles }).from(registrations).innerJoin(profiles, eq(profiles.id, registrations.profileId)).where(eq(registrations.eventId, eventId)).orderBy(profiles.name)).map(({ r, p }) => ({ Name: p.name, Email: p.email, Phone: p.phone, City: p.city, Status: r.status, Building: r.building, "Under 18": r.isMinor ? "yes" : "", "Signed up": stamp(r.createdAt) }));
    if (table === "beds") return (await tx.select({ name: profiles.name, l: logistics, room: sql<string | null>`(select rm.name from bed_assignments b join rooms rm on rm.id = b.room_id where b.event_id = ${eventId} and b.profile_id = ${profiles.id})` }).from(registrations).innerJoin(profiles, eq(profiles.id, registrations.profileId)).leftJoin(logistics, and(eq(logistics.eventId, eventId), eq(logistics.profileId, profiles.id))).where(and(eq(registrations.eventId, eventId), inArray(registrations.status, ["confirmed", "checked_in"]))).orderBy(profiles.name)).map(({ name, l, room }) => ({ Name: name, Arrives: when(l?.arrival ?? null), Leaves: when(l?.departure ?? null), "Needs a bed": l?.needsBed ? "yes" : "", "Women-only room": l?.womenOnlyRoom ? "yes" : "", Roommate: l?.roommateRequest, Room: room, Food: l ? FOOD_LABEL[l.food] : "", "T-shirt": l?.tshirt, Allergies: l?.allergies, "Access needs": l?.accessNeeds, "Emergency contact": l?.emergencyContact }));
    /* The newest answer for each person and partner counts, so changing your mind works. */
    const all = await tx.select({ c: consents, name: profiles.name, email: profiles.email, link: profiles.link, partner: partners.name }).from(consents).innerJoin(profiles, eq(profiles.id, consents.profileId)).innerJoin(partners, eq(partners.id, consents.partnerId)).innerJoin(sponsorships, and(eq(sponsorships.partnerId, partners.id), eq(sponsorships.eventId, eventId))).where(and(eq(consents.eventId, eventId), eq(consents.kind, "partner_share"))).orderBy(consents.createdAt);
    const last = new Map(all.map((x) => [`${x.c.profileId}:${x.c.partnerId}`, x]));
    return [...last.values()].filter((x) => x.c.granted).map((x) => ({ Partner: x.partner, Name: x.name, Email: x.email, Link: x.link, "Agreed on": stamp(x.c.createdAt) }));
  });
}
