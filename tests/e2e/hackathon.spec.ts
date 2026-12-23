import { as, eventId, expect, HACK, mail, open, say, sql, test } from "./kit";
test("a team submits, judges score, an organiser decides, and the result is public", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const id = await eventId(HACK), admin = await as(browser, "demo.admin@example.com"); say(admin);
  /* Two builders: one starts a team, the other joins with the code. */
  const cap = await as(browser, "demo.person30@example.com", { width: 390 }), mate = await as(browser, "demo.person31@example.com"); say(cap);
  await open(cap, `/events/${HACK}/team`); await cap.getByLabel("Team name").fill("Test Dink Tank"); await cap.getByRole("button", { name: "Create team" }).click();
  const code = await expect(async () => { expect(await sql`select 1 from teams where name = 'Test Dink Tank'`).toHaveLength(1); }).toPass().then(async () => (await sql<{ code: string }[]>`select i.code from team_invites i join teams t on t.id = i.team_id where t.name = 'Test Dink Tank'`)[0]!.code);
  await expect(cap.getByText(code)).toBeVisible();
  await open(mate, `/events/${HACK}/team`); await mate.getByLabel("Invite code").fill(code); await mate.getByRole("button", { name: "Join" }).click(); await expect(mate.getByRole("heading", { name: "Test Dink Tank" }).first()).toBeVisible();

  await open(cap, `/events/${HACK}/team`); await cap.getByLabel("Title", { exact: true }).fill("Kitchen Referee"); await cap.getByLabel(/One-line summary/).fill("Calls foot faults with an old phone.");
  await cap.getByLabel(/^Code/).fill("https://example.com/kitchen-referee"); await cap.getByLabel(/What existed before/).fill("Nothing");
  /* The draft saves by itself, and survives a reload. */
  await expect(async () => { expect(await sql`select 1 from projects where title = 'Kitchen Referee'`).toHaveLength(1); }).toPass({ timeout: 15_000 });
  await cap.reload(); await expect(cap.getByLabel("Title", { exact: true })).toHaveValue("Kitchen Referee");
  await open(cap, `/events/${HACK}/team`); await cap.getByRole("button", { name: "Submit project" }).click(); await mail("demo.person30@example.com", "submission_received");
  const [project] = await sql<{ id: string; slug: string }[]>`select id, slug from projects where title = 'Kitchen Referee'`;
  expect((await page.goto(`/projects/${project!.slug}`))?.status(), "private until the event ends").toBe(404);

  await open(admin, `/admin/events/${id}/judging`); await admin.getByRole("button", { name: "Assign judges" }).click();
  await expect(async () => { expect(await sql`select 1 from judge_assignments where project_id = ${project!.id}`).toHaveLength(3); }).toPass();
  const judges = await sql<{ email: string }[]>`select p.email from judge_assignments a join profiles p on p.id = a.judge_id where a.project_id = ${project!.id}`;
  for (const j of judges) {
    const judge = await as(browser, j.email, { width: 390 }); await open(judge, `/work/${HACK}/judge`);
    const item = judge.getByRole("listitem").filter({ hasText: "Kitchen Referee" }).first();
    for (const four of await item.getByRole("radio", { name: "4" }).all()) await four.check();
    await item.getByLabel(/Feedback for the team/).fill("Clear demo. Test it outdoors next."); await item.getByRole("button", { name: "Save scores" }).click();
    await expect(judge.getByText("0 tables to visit")).toBeVisible(); await judge.context().close();
  }
  await open(admin, `/admin/events/${id}/judging`); await expect(admin.getByText("3 of 3, 100%")).toBeVisible();
  await admin.getByLabel("Stage order for Kitchen Referee").fill("1"); await admin.getByRole("button", { name: "Confirm finalists" }).click(); await expect(admin.getByText("1 finalists confirmed.")).toBeVisible();
  await admin.goto(`/stage/${HACK}`); await expect(admin.getByTestId("stage-team")).toHaveText("Test Dink Tank"); await admin.keyboard.press("Space"); await expect(admin.getByRole("timer")).toHaveText("3:58", { timeout: 6000 });
  await open(admin, `/admin/events/${id}/judging`); await admin.getByLabel("Award", { exact: true }).fill("Best use of an old phone"); await admin.getByLabel("Project", { exact: true }).selectOption(project!.id); await admin.getByRole("button", { name: "Add award" }).click(); await expect(admin.getByText("Best use of an old phone").first()).toBeVisible();
  for (const to of ["Happening now", "Ended"]) { await open(admin, `/admin/events/${id}`); await admin.getByRole("radio", { name: new RegExp(`^${to}`) }).check(); await admin.getByRole("button", { name: "Change status" }).click(); await expect(admin.getByText(new RegExp(`Now: ${to}`))).toBeVisible(); }
  await page.goto(`/projects/${project!.slug}`); await expect(page.getByRole("heading", { level: 1 })).toContainText("Kitchen Referee"); await expect(page.getByText("Best use of an old phone")).toHaveCount(0);
  await open(admin, `/admin/events/${id}/judging`); await admin.getByRole("button", { name: "Publish results" }).click(); await mail("demo.person31@example.com", "results");
  await page.reload(); await expect(page.getByText("Best use of an old phone").first()).toBeVisible();
  await cap.goto(`/events/${HACK}/team`); await expect(cap.getByText("Test it outdoors next").first()).toBeVisible();
  await Promise.all([admin, cap, mate].map((p) => p.context().close()));
});
