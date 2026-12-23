import type { EVENT_STATUSES, EVENT_TYPES } from "../../db/schema";

export type EventStatus = (typeof EVENT_STATUSES)[number];
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_MOVES: Record<EventStatus, readonly EventStatus[]> = {
  draft: ["announced", "cancelled"],
  announced: ["open", "draft", "cancelled"],
  open: ["closed", "live", "cancelled"],
  closed: ["open", "live", "cancelled"],
  live: ["ended"],
  ended: ["archived", "live"],
  archived: [],
  cancelled: [],
};

export interface EventLike {
  type: EventType; status: EventStatus; slug: string;
  applyOpensAt: Date | null; applyClosesAt: Date | null; endsAt: Date; startsAt: Date;
  settings: { entry: "rsvp" | "application" };
}

/** Whether the entry form accepts people right now, judged by server time. */
export function entryOpen(e: EventLike, now = new Date()): boolean {
  if (e.status !== "open") return false;
  if (e.applyOpensAt && now < e.applyOpensAt) return false;
  if (e.applyClosesAt && now > e.applyClosesAt) return false;
  return true;
}

export interface MainAction { label: string; href: string | null; note?: string }

/** One main action per event page, and its label follows the event's status. */
export function mainAction(e: EventLike, now = new Date()): MainAction {
  const base = `/events/${e.slug}`;
  const apply = e.settings.entry === "application";
  switch (e.status) {
    case "announced": return { label: apply ? "Applications open soon" : "RSVPs open soon", href: null };
    case "open":
      if (entryOpen(e, now)) return { label: apply ? "Apply for a seat" : "Save my place", href: `${base}/apply` };
      return e.applyOpensAt && now < e.applyOpensAt
        ? { label: apply ? "Applications open soon" : "RSVPs open soon", href: null }
        : { label: apply ? "Applications are closed" : "RSVPs are closed", href: null };
    case "closed": return { label: apply ? "Applications are closed" : "RSVPs are closed", href: null };
    case "live": return { label: "Open the live page", href: `${base}/live` };
    case "ended": case "archived": return e.type === "meetup" ? { label: "This event has ended", href: null } : { label: "See what was built", href: `${base}/projects` };
    case "cancelled": return { label: "This event is cancelled", href: null };
    default: return { label: "Not announced yet", href: null };
  }
}

export const STATUS_LABEL: Record<EventStatus, string> = {
  draft: "Draft", announced: "Announced", open: "Open", closed: "Entry closed", live: "Happening now", ended: "Ended", archived: "Archived", cancelled: "Cancelled",
};
export const TYPE_LABEL: Record<EventType, string> = { meetup: "Meetup", hackathon: "Hackathon", house: "Hacker house" };
