import { as, eventId, expect, HOUSE, mail, open, say, sql, test } from "./kit";
const me = { name: "Zubeida Testwala", email: "test.zubeida@example.com", city: "Udaipur" }, hard = "The gears kept slipping, so I printed them eleven times until the twelfth one held";
test("an applicant goes from two answers to a paid seat, the door and a refund", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await open(page, `/events/${HOUSE}/apply`);
  await page.getByLabel(/Link to one thing you built/).fill("example.com/gearbox"); await page.getByLabel(/What was hard about it/).fill(hard); await page.getByLabel(/What will you ship/).fill("A gearbox that a stranger can print and use by Sunday");
  await page.getByLabel("Name", { exact: true }).fill(me.name); await page.getByLabel("Email").fill(me.email); await page.getByLabel("City").fill(me.city);
  await page.getByLabel(/I will be 18 or over/).check(); await page.getByLabel(/I have read the/).check();
  await page.getByRole("button", { name: "Send my application" }).click();
  await expect(page).toHaveURL(new RegExp(`/me/${HOUSE}`)); await mail(me.email, "application_received");

  const id = await eventId(HOUSE), admin = await as(browser, "demo.admin@example.com"); say(admin);
  await open(admin, `/admin/events/${id}/applications`); await admin.getByRole("button", { name: "Assign reviewers" }).click(); await expect(admin.getByText(/reviews assigned/)).toHaveCount(0);
  const readers = await expect(async () => { const r = await sql<{ email: string }[]>`select p.email from application_reviews r join applications a on a.id = r.application_id join profiles x on x.id = a.profile_id join profiles p on p.id = r.reviewer_id where x.email = ${me.email}`; expect(r).toHaveLength(2); }).toPass().then(() => sql<{ email: string }[]>`select p.email from application_reviews r join applications a on a.id = r.application_id join profiles x on x.id = a.profile_id join profiles p on p.id = r.reviewer_id where x.email = ${me.email}`);
  expect(await admin.content()).not.toContain(me.name);

  for (const r of readers) {
    const reader = await as(browser, r.email), res = await reader.goto(`/work/${HOUSE}/review`), html = await res!.text();
    expect(html).toContain("gears kept slipping"); for (const secret of [me.name, "Zubeida", me.email, me.city]) expect(html, `reviewer sees ${secret}`).not.toContain(secret);
    await open(reader, `/work/${HOUSE}/review`);
    const item = reader.getByRole("listitem").filter({ hasText: hard });
    for (const q of ["It works", "It was hard", "The plan is realistic"]) await item.getByRole("group", { name: q }).getByRole("radio", { name: "5" }).check();
    await item.getByRole("button", { name: "Save scores" }).click(); await expect(item.getByRole("button", { name: "Update" })).toBeVisible();
    await reader.context().close();
  }
  await open(admin, `/admin/events/${id}/applications`);
  const row = admin.getByRole("row").filter({ hasText: "A gearbox that a stranger can print" }); await expect(row).toContainText("15.0 of 15"); await expect(row).toContainText("Hidden until decided");
  await row.getByRole("checkbox").check(); await admin.getByLabel("Decision").selectOption("accepted"); await admin.getByRole("button", { name: "Decide and email" }).click();
  await expect(admin.getByText("1 application accepted")).toBeVisible();

  const m = await mail(me.email, "accepted"); expect(m.body).toContain("₹500"); await open(page, m.url);
  await page.getByRole("button", { name: /₹500/ }).click(); await expect(page.getByRole("heading", { name: "Pretend payment window" })).toBeVisible();
  await page.getByRole("button", { name: "Payment works" }).click(); await expect(page).toHaveURL(new RegExp(`/me/${HOUSE}`));
  await expect(page.getByRole("img", { name: /QR/i })).toBeVisible(); await expect(page.getByText("Deposit: ₹500 received")).toBeVisible();

  /* Logistics: private details, then the door, then the refund an admin approves. */
  await open(page, `/me/${HOUSE}/logistics`); await page.getByRole("group", { name: "Food" }).getByRole("radio", { name: /jain/i }).check(); await page.getByLabel(/Allergies/).fill("Peanuts"); await page.getByLabel(/Emergency contact/).fill("Test Contact 9000000000"); await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: /./ }).first()).toBeVisible();
  const door = await as(browser, "demo.person111@example.com", { width: 390 }); await door.goto(`/work/${HOUSE}/door`);
  const list = await door.request.get(`/api/door/${HOUSE}`).then((r) => r.text()); expect(list).toContain(me.name); expect(list).not.toContain("Peanuts");
  await door.getByLabel("Find by name").fill("zubeida"); await door.getByRole("listitem").filter({ hasText: me.name }).getByRole("button").click(); await expect(door.getByTestId("queued")).toHaveCount(0);
  await open(admin, `/admin/events/${id}/money`); await admin.getByRole("row").filter({ hasText: me.name }).getByRole("checkbox").check(); await admin.getByRole("button", { name: "Send refunds" }).click();
  await expect(admin.getByText("1 refunds sent")).toHaveCount(0); await mail(me.email, "refund_sent");
  await expect(async () => { await page.goto(`/me/${HOUSE}`); await expect(page.getByText("Deposit: ₹500 refunded")).toBeVisible({ timeout: 1500 }); }).toPass();
  const log = await sql`select action from audit_log where action in ('refund.approved')`; expect(log.length).toBeGreaterThan(0);
  await door.context().close(); await admin.context().close();
});
