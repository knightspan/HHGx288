import { and, asc, eq, inArray } from "drizzle-orm";
import { PrintButton } from "@/components/ui/bits";
import { asSystem } from "@/db/client";
import { profiles, registrations } from "@/db/schema";
import { adminEvent } from "@/lib/admin/event";
import { stamp } from "@/lib/time";
export const metadata = { title: "Paper door list" };
/** For the day the phones fail. Names only, so a lost sheet gives away as little as possible. */
export default async function Paper({ params }: { params: Promise<{ id: string }> }) {
  const { e } = await adminEvent((await params).id);
  const people = await asSystem((tx) => tx.select({ id: registrations.id, name: profiles.name, status: registrations.status }).from(registrations).innerJoin(profiles, eq(profiles.id, registrations.profileId)).where(and(eq(registrations.eventId, e.id), inArray(registrations.status, ["confirmed", "checked_in"]))).orderBy(asc(profiles.name)));
  return <><div className="no-print mb-6 flex max-w-[70ch] flex-col items-start gap-3"><p>Print this the evening before. If the phones fail, tick people in by hand. Later, open the Door page, search each name and check them in there. Shred the sheet afterwards.</p><PrintButton>Print the list</PrintButton></div>
    <h2>{e.title}: door list</h2><p className="mb-4">{people.length} people. Printed {stamp(new Date())}.</p>
    <ul className="columns-2 gap-8 md:columns-3">{people.map((p) => <li key={p.id} className="flex break-inside-avoid items-center gap-3 border-b border-ink py-1"><span aria-hidden="true" className="inline-block h-5 w-5 shrink-0 border-2 border-ink text-center leading-4">{p.status === "checked_in" ? "✓" : ""}</span>{p.name}{p.status === "checked_in" ? <span className="sr-only"> (inside)</span> : null}</li>)}</ul></>;
}
