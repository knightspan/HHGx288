import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { logisticsAction } from "../../actions";
import { PageHero, Section } from "@/components/site/chrome";
import { ActionForm } from "@/components/ui/form";
import { asActor } from "@/db/client";
import { applications, logistics, registrations } from "@/db/schema";
import { getEvent } from "@/lib/queries";
import { requirePerson } from "@/lib/server";
import { toLocalInput } from "@/lib/time";
import { FOOD_WORDS } from "@/lib/words";
export const metadata: Metadata = { title: "Travel, bed and food", robots: { index: false } };
export default async function Logistics({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, a = await requirePerson(`/me/${slug}/logistics`), d = await getEvent(slug);
  if (!d) notFound();
  const mine = <T extends typeof logistics | typeof registrations | typeof applications>(t: T) => and(eq(t.eventId, d.event.id), eq(t.profileId, a.profileId));
  const [l, r, app] = await asActor(a, async (tx) => [(await tx.select().from(logistics).where(mine(logistics)))[0], (await tx.select().from(registrations).where(mine(registrations)))[0], (await tx.select().from(applications).where(mine(applications)))[0]] as const);
  if (!r || !["confirmed", "checked_in"].includes(r.status)) redirect(`/me/${slug}`);
  return <><PageHero title="Travel, bed and food" intro={`For ${d.event.title}. You can change this until we start.`} /><main id="main"><Section tone="ivory" tight><div className="max-w-[760px]"><ActionForm action={logisticsAction} submit="Save" fields={[
    { name: "eventId", label: "", type: "hidden", defaultValue: d.event.id },
    { name: "arrival", label: "I arrive", type: "datetime-local", half: true, optional: true, defaultValue: toLocalInput(l?.arrival ?? d.event.startsAt), why: "So somebody is at the door." }, { name: "departure", label: "I leave", type: "datetime-local", half: true, optional: true, defaultValue: toLocalInput(l?.departure ?? d.event.endsAt) },
    { name: "needsBed", label: "I need a bed", type: "checkbox", optional: true, defaultChecked: l?.needsBed ?? app?.needsBed, why: "Beds are near the venue." }, { name: "womenOnlyRoom", label: "I would like a women-only room", type: "checkbox", optional: true, defaultChecked: l?.womenOnlyRoom },
    { name: "roommateRequest", label: "Somebody you would like to share with", optional: true, defaultValue: l?.roommateRequest, why: "We try, and we always ask them as well." },
    { name: "food", label: "Food", type: "radio", defaultValue: l?.food ?? "veg", options: Object.entries(FOOD_WORDS).map(([value, label]) => ({ value, label })) },
    { name: "allergies", label: "Allergies", type: "textarea", rows: 2, optional: true, defaultValue: l?.allergies, why: "Only organisers of this event see this. We delete it 30 days after the event." },
    { name: "tshirt", label: "T-shirt size", type: "select", half: true, optional: true, defaultValue: l?.tshirt, options: ["", "XS", "S", "M", "L", "XL", "XXL", "3XL"].map((v) => ({ value: v, label: v || "No T-shirt" })) },
    { name: "accessNeeds", label: "Access needs", type: "textarea", rows: 2, optional: true, defaultValue: l?.accessNeeds, why: "The venue is a basement. Tell us what would make it work for you. Deleted 30 days after the event." },
    { name: "emergencyContact", label: "Emergency contact: name and phone", optional: true, defaultValue: l?.emergencyContact, why: "Used only in an emergency. Please tell them you gave us their number. Deleted 30 days after the event." },
  ]} /></div></Section></main></>;
}
