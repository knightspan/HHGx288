import { env } from "./env";
interface E { id: string; slug: string; title: string; tagline: string; startsAt: Date; endsAt: Date; venueName: string; venueAddress: string; updatedAt: Date; status: string }
const z = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const esc = (v: string) => v.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");
/* Lines longer than 75 bytes must be folded, or some calendars drop them. */
const fold = (l: string) => { const out: string[] = []; let cur = ""; for (const ch of l) { if (Buffer.byteLength(cur + ch) > 73) { out.push(cur); cur = " "; } cur += ch; } return [...out, cur].join("\r\n"); };
export const ics = (e: E) => [
  "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hacker House Gurgaon//Events//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
  `UID:${e.id}@hacker-house-gurgaon`, `DTSTAMP:${z(e.updatedAt)}`, `DTSTART:${z(e.startsAt)}`, `DTEND:${z(e.endsAt)}`, `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(`${e.tagline}\n${env.SITE_URL}/events/${e.slug}`)}`,
  `LOCATION:${esc(`${e.venueName}, ${e.venueAddress}`)}`, `URL:${env.SITE_URL}/events/${e.slug}`, `STATUS:${e.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`,
  "BEGIN:VALARM", "TRIGGER:-PT3H", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
].map(fold).join("\r\n");
export const googleCalendar = (e: E) => `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${z(e.startsAt)}/${z(e.endsAt)}`, details: `${e.tagline}\n${env.SITE_URL}/events/${e.slug}`, location: `${e.venueName}, ${e.venueAddress}`, ctz: "Asia/Kolkata" })}`;
