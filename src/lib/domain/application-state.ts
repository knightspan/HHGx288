import type { APPLICATION_STATUSES } from "../../db/schema";

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/* The only list of allowed moves. PROMPT.md section 7, plus three the product needs:
   waitlisted -> accepted (a seat frees up), waitlisted/submitted/in_review -> withdrawn (people change plans). */
export const TRANSITIONS: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  draft: ["submitted"],
  submitted: ["in_review", "withdrawn"],
  in_review: ["accepted", "waitlisted", "declined", "withdrawn"],
  accepted: ["confirmed", "expired", "withdrawn"],
  waitlisted: ["accepted", "declined", "withdrawn"],
  declined: [],
  confirmed: ["checked_in", "no_show", "cancelled"],
  expired: [],
  withdrawn: [],
  checked_in: [],
  /* Only to put right a door mistake. */
  no_show: ["checked_in"],
  cancelled: [],
};

/** Statuses that hold one of the event's seats. */
export const HOLDS_SEAT: readonly ApplicationStatus[] = ["accepted", "confirmed", "checked_in"];
/** Reviewers lose sight of an application, and organisers may see names, once it leaves review. */
export const DECIDED: readonly ApplicationStatus[] = ["accepted", "waitlisted", "declined", "confirmed", "expired", "checked_in", "no_show", "cancelled"];

export const canMove = (from: ApplicationStatus, to: ApplicationStatus) => TRANSITIONS[from].includes(to);

export class StateError extends Error {
  constructor(from: string, to: string) { super(`An application cannot move from ${from} to ${to}.`); this.name = "StateError"; }
}
