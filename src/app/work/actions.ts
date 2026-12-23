"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { type ActionState, formData, getActor, line, limit, maybe, run, uuid, whole } from "../(site)/action-kit";
import { submitReview } from "@/lib/services/applications";
import { closeBooking, handleIncident, saveProgress } from "@/lib/services/house";
import { declareConflict, saveScores } from "@/lib/services/judging";
type A = Promise<ActionState>;
const act = (work: (f: Record<string, string>) => Promise<Omit<ActionState, "at"> | void>) => async (_: ActionState, f: FormData): A => run(async () => { await limit("crew", 400, 600); const out = await work(formData(f)); refresh(); return out; });
export const reviewAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const v = z.object({ id: uuid, works: whole(1, 5), hard: whole(1, 5), realistic: whole(1, 5), note: maybe(1500), tags: maybe(120) }).parse(f), { id, ...r } = v;
  const { thirdReader } = await submitReview(await getActor(), id, r);
  return { message: thirdReader ? "Saved. You and the other reader disagree, so a third person will read it." : "Saved." };
})(s, d);
export const scoreAction = async (s: ActionState, d: FormData): A => act(async (f) => {
  const values = Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith("c-")).map(([k, v]) => [k.slice(2), Number(v)]));
  await saveScores(await getActor(), uuid.parse(f.eventId), uuid.parse(f.projectId), values, maybe(1500).parse(f.note));
  return { message: "Scores saved. You can change them until results are published." };
})(s, d);
export const conflictAction = async (s: ActionState, d: FormData): A => act(async (f) => { await declareConflict(await getActor(), uuid.parse(f.eventId), uuid.parse(f.projectId)); return { message: "Thank you. You will not see that project again." }; })(s, d);
export const progressAction = async (s: ActionState, d: FormData): A => act(async (f) => { const v = z.object({ teamId: uuid, checkpoint: whole(1, 3), status: z.enum(["green", "amber", "red"], "Choose a colour."), blocker: maybe(300), note: maybe(1000) }).parse(f); await saveProgress(await getActor(), uuid.parse(f.eventId), v); return { message: "Saved." }; })(s, d);
export const mentorDoneAction = async (s: ActionState, d: FormData): A => act(async (f) => { await closeBooking(await getActor(), uuid.parse(f.eventId), uuid.parse(f.id), f.status === "done" ? "done" : "cancelled"); })(s, d);
export const incidentAction = async (s: ActionState, d: FormData): A => act(async (f) => { const v = z.object({ status: z.enum(["new", "handling", "closed"]), note: line("A note", 2000) }).parse(f); await handleIncident(await getActor(), uuid.parse(f.eventId), uuid.parse(f.id), v.status, v.note); return { message: "Note added." }; })(s, d);
