import { as, eventId, expect, link, mail, MEETUP, open, sql, test } from "./kit";
const me = { name: "Test Asha", email: "test.asha@example.com" };
test("a visitor saves a place without an account, gets a QR, and is checked in with the network off", async ({ page, browser }) => {
  await open(page, `/events/${MEETUP}/apply`);
  await page.getByRole("button", { name: "Save my place" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Please fix" })).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill(me.name); await page.getByLabel("Email").fill(me.email);
  await page.getByLabel("Phone").fill("98765 43210"); await page.getByLabel("City").fill("Jaipur");
  await page.getByLabel(/What are you building/).fill("A line judge made from an old phone");
  await page.getByLabel(/I am 18 or over/).check(); await page.getByLabel(/I have read the/).check();
  await page.getByRole("button", { name: "Save my place" }).click();
  await expect(page).toHaveURL(new RegExp(`/me/${MEETUP}`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/You are in/);
  await expect(page.getByRole("img", { name: /QR/i })).toBeVisible();
  await expect(page.locator("[data-rail]"), "nothing may cross the QR").toBeHidden();

  /* The email link works on another device, with no sign-in. */
  const m = await mail(me.email, "rsvp_confirmed"); expect(m.subject).toContain("Builder meetup");
  const other = await browser.newContext(), p2 = await other.newPage(); await p2.goto(m.url);
  await expect(p2.getByRole("img", { name: /QR/i })).toBeVisible(); await other.close();

  /* The volunteer's phone: load once, lose the network, reload, let somebody in, get the network back. */
  const door = await as(browser, "demo.person111@example.com", { width: 390 });
  const wire = await link(), doorUrl = `${wire.url}/work/${MEETUP}/door`; await door.goto(doorUrl);
  await expect(door.getByText("This page now opens without internet.", { exact: false })).toBeVisible({ timeout: 20_000 });
  wire.cut(); await door.reload();
  await expect(door.getByText("Offline, still working")).toBeVisible();
  await door.getByLabel("Find by name").fill("asha");
  await door.getByRole("listitem").filter({ hasText: me.name }).getByRole("button").click();
  await expect(door.getByTestId("verdict")).toContainText(me.name); await expect(door.getByTestId("queued")).toHaveText("1 to send");
  await door.reload(); await expect(door.getByTestId("queued")).toHaveText("1 to send");
  const id = await eventId(MEETUP), scans = () => sql`select 1 from check_ins c join tickets t on t.id = c.ticket_id join profiles p on p.id = t.profile_id where c.event_id = ${id} and p.email = ${me.email}`;
  expect(await scans()).toHaveLength(0);
  wire.mend();
  await expect(door.getByTestId("queued")).toHaveCount(0, { timeout: 25_000 });
  expect(await scans()).toHaveLength(1);
  /* Typing an address proves nothing. Once its owner opens the email link, the session that only typed it ends. */
  await page.goto(`/me/${MEETUP}`); await expect(page).toHaveURL(/\/signin/);
  await page.goto(m.url); await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Checked in/);
  /* A volunteer's copy of the list holds names and nothing else about people. */
  const kept = await door.evaluate((k) => localStorage.getItem(k) ?? "", `door:${MEETUP}`);
  expect(kept).toContain(me.name); for (const secret of [me.email, "98765", "Jaipur"]) expect(kept).not.toContain(secret);
  await door.context().close(); wire.close();
});
test("signing in is one link and one tap, and the link works once", async ({ page, browser }) => {
  await open(page, "/signin?next=/work"); await page.getByLabel("Email").fill("demo.person112@example.com"); await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("status").filter({ hasText: /link/i }).first()).toBeVisible();
  const m = await mail("demo.person112@example.com", "sign_in");
  await open(page, m.url); await page.getByRole("button", { name: "Sign me in" }).click(); await expect(page).toHaveURL(/\/work$/);
  const again = await (await browser.newContext()).newPage(); await open(again, m.url); await again.getByRole("button", { name: "Sign me in" }).click();
  await expect(again.getByRole("alert").first()).toBeVisible(); await expect(again).not.toHaveURL(/\/work$/); await again.context().close();
});
test("people see only what their role allows", async ({ page, browser }) => {
  await page.goto("/admin"); await expect(page).toHaveURL(/\/signin/);
  const id = await eventId(MEETUP), volunteer = await as(browser, "demo.person111@example.com"), member = await as(browser, "demo.person20@example.com"), organiser = await as(browser, "demo.organiser@example.com");
  for (const path of ["/admin", `/admin/events/${id}/people`, `/api/admin/export?table=guests&event=${id}`, `/work/${MEETUP}/safety`, `/stage/${MEETUP}`]) expect((await volunteer.goto(path))?.status(), `volunteer ${path}`).toBe(404);
  for (const path of ["/admin", `/work/${MEETUP}/door`]) expect((await member.goto(path))?.status(), `member ${path}`).toBe(404);
  expect((await member.request.get(`/api/door/${MEETUP}`)).status()).toBe(403);
  expect((await organiser.request.get(`/api/admin/export?table=guests&event=${id}`)).status()).toBe(200);
  for (const path of ["/api/admin/export?table=profiles", `/api/admin/export?table=access_tokens&event=${id}`, `/api/admin/export?table=incidents&event=${id}`]) expect((await organiser.request.get(path)).status(), path).toBe(404);
  await Promise.all([volunteer, member, organiser].map((p) => p.context().close()));
});
