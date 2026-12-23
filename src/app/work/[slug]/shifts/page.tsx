import { eq, inArray } from "drizzle-orm";
import { claimShiftAction } from "../../../(site)/me/actions";
import { ActionButton } from "@/components/ui/form";
import { asSystem } from "@/db/client";
import { crewShiftClaims, crewShifts, profiles } from "@/db/schema";
import { crewPage } from "@/lib/crew";
import { clock, stamp } from "@/lib/time";
export default async function Shifts({ params }: { params: Promise<{ slug: string }> }) {
  const { a, e } = await crewPage((await params).slug, ["volunteer", "mentor", "judge", "safety"]);
  const d = await asSystem(async (tx) => { const list = await tx.select().from(crewShifts).where(eq(crewShifts.eventId, e.id)).orderBy(crewShifts.startsAt); return { list, claims: list.length ? await tx.select({ shiftId: crewShiftClaims.shiftId, id: profiles.id, name: profiles.name }).from(crewShiftClaims).innerJoin(profiles, eq(profiles.id, crewShiftClaims.profileId)).where(inArray(crewShiftClaims.shiftId, list.map((s) => s.id))) : [] }; });
  return <><h1 className="mb-2">Shifts</h1><p className="mb-6">Pick what suits you. Eat first, swap freely, and tell an organiser if you need to drop one on the day.</p>{d.list.length ? <ul className="grid gap-4 md:grid-cols-2">{d.list.map((s) => { const on = d.claims.filter((c) => c.shiftId === s.id), mine = on.some((c) => c.id === a.profileId), free = s.people - on.length; return <li key={s.id} className="card flex flex-col gap-2"><h2>{s.title}</h2><p className="font-bold">{stamp(s.startsAt)} to {clock(s.endsAt)}</p><p>{s.briefing}</p><p>{on.length ? on.map((c) => c.name).join(", ") : "Nobody yet"}. {free > 0 ? `${free} more needed.` : "Full."}</p>{mine || free > 0 ? <ActionButton action={claimShiftAction} values={{ shiftId: s.id, drop: mine ? "yes" : "no" }} className={mine ? "btn btn-white" : "btn"}>{mine ? "Drop this shift" : "Take this shift"}</ActionButton> : null}</li>; })}</ul> : <p className="card">Shifts are not published yet.</p>}</>;
}
