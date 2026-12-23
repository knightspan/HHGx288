import { healthy } from "./healthy";
import { as, eventId, expect, HACK, HOUSE, MEETUP, open, say, sql, test } from "./kit";
const ADMIN = "demo.admin@example.com", OLD = "demo-hackathon";
/* Every private screen, as somebody who may open it. "ID" becomes the event's own id. */
const TABS = ["", "/settings", "/people", "/people/paper", "/house", "/news", "/money"], LISTS = ["sessions", "tracks", "challenges", "people", "faqs", "meals", "shifts", "budget"];
const SCREENS: [who: string, slug: string, paths: string[]][] = [
  [ADMIN, HOUSE, ["/admin", "/admin/events/new", "/admin/people", "/admin/partners", "/admin/email", "/admin/exports", "/admin/audit"]],
  [ADMIN, HOUSE, [...TABS, "/applications", "/applications?show=accepted&view=cards", "/judging"].map((t) => `/admin/events/ID${t}`)],
  [ADMIN, HOUSE, [...LISTS, "rubric", "rooms", "slots"].map((t) => `/admin/events/ID/edit/${t}`)],
  [ADMIN, MEETUP, TABS.map((t) => `/admin/events/ID${t}`)],
  [ADMIN, HACK, ["", "/people", "/house", "/judging", "/edit/rubric"].map((t) => `/admin/events/ID${t}`)],
  [ADMIN, OLD, [...TABS, "/judging"].map((t) => `/admin/events/ID${t}`)],
  [ADMIN, OLD, [`/stage/${OLD}`]],
  ["demo.person111@example.com", MEETUP, ["/work", `/work/${MEETUP}`, `/work/${MEETUP}/door`, `/work/${MEETUP}/shifts`]],
  ["demo.person112@example.com", MEETUP, ["/work"]],
  ["demo.person1@example.com", OLD, ["/me", `/me/${OLD}`, `/events/${OLD}/team`]],
  ["demo.person77@example.com", HOUSE, ["/me", `/me/${HOUSE}`]],
  ["demo.person3@example.com", MEETUP, ["/me", `/me/${MEETUP}`]],
];
test.describe("every private screen", () => {
  test.describe.configure({ mode: "parallel" });
  for (const [who, slug, paths] of SCREENS) for (const width of [390, 1280]) test(`${paths[0]} and ${paths.length - 1} more, ${slug}, ${width} px`, async ({ browser }) => {
    test.setTimeout(120_000);
    const first = await as(browser, who, { width }), id = await eventId(slug);
    for (const path of paths) { const page = await first.context().newPage(); await test.step(path, () => healthy(page, () => open(page, path.replace("ID", id)))); await page.close(); }
    await first.context().close();
  });
});
test("crew roles open their own tools at every event they belong to", async ({ browser }) => {
  for (const { email, slug, role } of await sql<{ email: string; slug: string; role: string }[]>`select distinct on (r.role) p.email, e.slug, r.role from event_roles r join profiles p on p.id = r.profile_id join events e on e.id = r.event_id where r.role in ('reviewer', 'judge', 'mentor', 'safety') order by r.role, p.email`) {
    const page = await as(browser, email, { width: 390 }); await healthy(page, () => open(page, `/work/${slug}/${{ reviewer: "review", judge: "judge", mentor: "mentor", safety: "safety" }[role]}`)); await page.context().close();
  }
});
test("an organiser puts right somebody the door missed, and the pass follows", async ({ browser }) => {
  const id = await eventId(OLD), [p] = await sql<{ id: string; name: string; email: string }[]>`update registrations r set status = 'no_show' from profiles p where p.id = r.profile_id and r.event_id = ${id} and r.id = (select id from registrations where event_id = ${id} and status = 'checked_in' order by created_at desc limit 1) returning p.id, p.name, p.email`;
  const page = await as(browser, ADMIN); say(page); await open(page, `/admin/events/${id}/people?q=${encodeURIComponent(p!.email)}`);
  await page.getByRole("button", { name: "They did come" }).click(); await expect(page.getByRole("cell", { name: /checked in/i })).toBeVisible();
  const [log] = await sql<{ n: number }[]>`select count(*)::int n from audit_log where action = 'attendance.corrected' and event_id = ${id}`; expect(log!.n).toBe(1);
});
test("emergency details open in one tap, and the log shows who looked", async ({ browser }) => {
  const id = await eventId(MEETUP), [p] = await sql<{ id: string }[]>`select p.id from registrations r join profiles p on p.id = r.profile_id where r.event_id = ${id} and r.status = 'confirmed' limit 1`;
  const page = await as(browser, ADMIN, { width: 390 }); await open(page, `/admin/people/${p!.id}`); await page.getByRole("link", { name: "Emergency details" }).first().click();
  await expect(page.getByRole("heading", { name: "Emergency details" })).toBeVisible();
  const [log] = await sql<{ n: number }[]>`select count(*)::int n from audit_log where action = 'emergency.viewed' and subject = ${p!.id}`; expect(log!.n).toBeGreaterThan(0);
});
