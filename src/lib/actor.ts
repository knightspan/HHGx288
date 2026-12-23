import type { DbActor } from "../db/client";
import type { ROLES } from "../db/schema";
import { NotAllowed } from "./errors";

export type Role = (typeof ROLES)[number];
export interface Actor extends DbActor {
  name: string; email: string | null; isAdmin: boolean;
  /** Email address proven by opening a link or signing in with Google or GitHub. */
  verified: boolean;
  roles: { eventId: string; role: Role }[];
}
export const VISITOR: Actor = { profileId: null, mode: "visitor", crewEventId: null, name: "", email: null, isAdmin: false, verified: false, roles: [] };

/* These mirror app.is_admin / app.has_role / app.staff in drizzle/0001_security.sql. */
export const isAdmin = (a: Actor) => a.mode === "member" && a.isAdmin;
export function hasRole(a: Actor, eventId: string, ...wanted: Role[]): boolean {
  return a.roles.some((r) => r.eventId === eventId && wanted.includes(r.role)
    && (a.mode === "member" || (a.mode === "crew" && a.crewEventId === eventId && r.role !== "organiser")));
}
export const isStaff = (a: Actor, eventId: string) => isAdmin(a) || hasRole(a, eventId, "organiser");
export const isAnyStaff = (a: Actor) => isAdmin(a) || (a.mode === "member" && a.roles.some((r) => r.role === "organiser"));

export function mustBeAdmin(a: Actor) { if (!isAdmin(a)) throw new NotAllowed(); }
export function mustBeStaff(a: Actor, eventId: string) { if (!isStaff(a, eventId)) throw new NotAllowed(); }
export function mustHaveRole(a: Actor, eventId: string, ...roles: Role[]) { if (!isStaff(a, eventId) && !hasRole(a, eventId, ...roles)) throw new NotAllowed(); }
export function mustBePerson(a: Actor): string { if (!a.profileId) throw new NotAllowed(); return a.profileId; }
