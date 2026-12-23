import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { asSystem } from "../../db/client";
import { FOOD_CHOICES, logistics, mealChecks, meals, profiles, registrations } from "../../db/schema";
export const FOOD_LABEL: Record<(typeof FOOD_CHOICES)[number], string> = { veg: "Vegetarian", nonveg: "Non-vegetarian", vegan: "Vegan", jain: "Jain", egg: "Egg" };
/** Plates per meal and food type. Somebody who arrives later or leaves earlier is not counted for that meal. Call only after a staff check. */
export const headcount = (eventId: string) => asSystem(async (tx) => {
  const list = await tx.select().from(meals).where(eq(meals.eventId, eventId)).orderBy(meals.servedAt);
  const people = await tx.select({ id: profiles.id, name: profiles.name, food: logistics.food, arrival: logistics.arrival, departure: logistics.departure, allergies: logistics.allergies }).from(registrations).innerJoin(profiles, eq(profiles.id, registrations.profileId)).leftJoin(logistics, and(eq(logistics.eventId, eventId), eq(logistics.profileId, registrations.profileId))).where(and(eq(registrations.eventId, eventId), inArray(registrations.status, ["confirmed", "checked_in"]))).orderBy(profiles.name);
  const served = new Map((await tx.select({ id: mealChecks.mealId, n: sql<number>`count(*)::int` }).from(mealChecks).where(eq(mealChecks.eventId, eventId)).groupBy(mealChecks.mealId)).map((x) => [x.id, x.n]));
  return { people, allergies: people.filter((p) => p.allergies), unanswered: people.filter((p) => !p.food).length, meals: list.map((m) => { const here = people.filter((p) => (!p.arrival || p.arrival <= m.servedAt) && (!p.departure || p.departure >= m.servedAt)); return { ...m, served: served.get(m.id) ?? 0, total: here.length, unknown: here.filter((p) => !p.food).length, by: Object.fromEntries(FOOD_CHOICES.map((f) => [f, here.filter((p) => p.food === f).length])) as Record<(typeof FOOD_CHOICES)[number], number> }; }) };
});
