/* Stored in UTC, shown in Asia/Kolkata. India has one time zone and no daylight saving, so +05:30 is always right. */
const TZ = "Asia/Kolkata";
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, ...o });
const parts = (d: Date) => Object.fromEntries(f({ day: "numeric", month: "long", year: "numeric", weekday: "long", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(d).map((p) => [p.type, p.value]));

export const day = (d: Date) => { const p = parts(d); return `${p.day} ${p.month}`; };
export const longDay = (d: Date) => { const p = parts(d); return `${p.weekday} ${p.day} ${p.month} ${p.year}`; };
export const weekday = (d: Date) => parts(d).weekday!;
export const clock = (d: Date) => { const p = parts(d); return `${p.hour}${p.minute === "00" ? "" : `:${p.minute}`} ${p.dayPeriod!.toLowerCase()}`; };
export const stamp = (d: Date) => `${day(d)}, ${clock(d)}`;
export const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

export function dateRange(a: Date, b: Date): string {
  if (dayKey(a) === dayKey(b)) return `${longDay(a)}, ${clock(a)} to ${clock(b)}`;
  return `${longDay(a)}, ${clock(a)} to ${longDay(b)}, ${clock(b)}`;
}
export function shortRange(a: Date, b: Date): string {
  const p = parts(a), q = parts(b);
  if (dayKey(a) === dayKey(b)) return `${p.day} ${p.month} ${p.year}`;
  return p.month === q.month ? `${p.day}–${q.day} ${q.month} ${q.year}` : `${p.day} ${p.month} – ${q.day} ${q.month} ${q.year}`;
}
/** "2027-01-30T16:00" typed by an organiser means Indian time. */
export const fromLocalInput = (v: string): Date => new Date(`${v}:00+05:30`);
export const toLocalInput = (d: Date | null | undefined): string => d ? new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 16) : "";
export const ist = (v: string) => new Date(`${v}+05:30`);
