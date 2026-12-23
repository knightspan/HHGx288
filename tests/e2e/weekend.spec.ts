import type { Page } from "@playwright/test";
import { as, eventId, expect, HOUSE, open, say, test } from "./kit";
/* A hacker house from copying the last one to the certificate. Every screen is a phone, and everything is done with the site alone. */
const TITLE = "Mock weekend", phone = { width: 390 };
const inIndia = (ms: number) => new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 16), HOUR = 3_600_000;
const saved = (p: Page, text: string | RegExp) => expect(p.getByText(text).first()).toBeVisible();
test("a mock weekend runs from a phone", async ({ browser }) => {
  test.setTimeout(240_000);
  const admin = await as(browser, "demo.admin@example.com", phone); say(admin); let home = "", slug = "";
  const tab = (t: string) => open(admin, `${home}${t}`), move = async (to: string) => { await tab(""); await admin.getByRole("radio", { name: new RegExp(`^${to}`) }).check(); await admin.getByRole("button", { name: "Change status" }).click(); await saved(admin, new RegExp(`Now: ${to}`)); };
  await test.step("copy the last event and set it up", async () => {
    await open(admin, `/admin/events/${await eventId(HOUSE)}`); await admin.getByLabel("New title").fill(TITLE); await admin.getByLabel(/New start/).fill(inIndia(Date.now() - HOUR)); await admin.getByRole("button", { name: "Duplicate" }).click();
    await expect(admin.getByRole("heading", { level: 1, name: TITLE })).toBeVisible(); home = new URL(admin.url()).pathname;
    await tab("/settings"); slug = await admin.getByLabel("Address").first().inputValue(); await admin.getByLabel("Sign-ups open").fill(inIndia(Date.now() - 2 * HOUR)); await admin.getByLabel("Sign-ups close").fill(inIndia(Date.now() + 9 * HOUR)); await admin.getByLabel(/Submissions close/).fill(inIndia(Date.now() + 9 * HOUR)); await admin.getByRole("button", { name: "Save details" }).click(); await saved(admin, /^Saved/);
    await admin.getByRole("radio", { name: /^RSVP/ }).check(); await admin.getByRole("button", { name: "Save switches" }).click(); await saved(admin, /^Saved/);
    await move("Announced");
  });
  await test.step("it cannot open before somebody signs for the safe number of people", async () => {
    await tab(""); await admin.getByRole("radio", { name: /^Open/ }).check(); await admin.getByRole("button", { name: "Change status" }).click(); await saved(admin, /occupancy.*(confirm|written)/i);
    const safe = admin.getByRole("listitem").filter({ hasText: "Safe overnight occupancy" }); await safe.getByRole("checkbox").check(); await safe.getByRole("textbox").fill("Test letter, 1 March, in the red folder"); await safe.getByRole("button", { name: "Save" }).click(); await expect(safe.getByText("Done: Safe overnight")).toBeVisible();
    await move("Open");
  });
  const guest = async (name: string) => {
    const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage(); say(p); await open(p, `/events/${slug}/apply`);
    await p.getByLabel("Name", { exact: true }).fill(name); await p.getByLabel("Email").fill(`${name.toLowerCase().replace(" ", ".")}@example.com`); await p.getByLabel("Phone").fill("98765 43210"); await p.getByLabel("City").fill("Indore"); await p.getByLabel(/What are you building/).fill("A net that counts"); await p.getByLabel(/18 or over/).check(); await p.getByLabel(/I have read the/).check();
    await p.getByRole("button", { name: "Save my place" }).click(); await expect(p).toHaveURL(new RegExp(`/me/${slug}`)); return p;
  };
  const farah = await guest("Weekend Farah"), ishan = await guest("Weekend Ishan"), kiran = await guest("Weekend Kiran"), meher = await guest("Weekend Meher");
  await test.step("a guest fills in the form and an organiser gives them a bed", async () => {
    await open(farah, `/me/${slug}/logistics`); await farah.getByLabel(/I need a bed/).check(); await farah.getByRole("radio", { name: /jain/i }).check(); await farah.getByLabel(/Emergency contact/).fill("Test Contact 9000000000"); await farah.getByRole("button", { name: "Save" }).click(); await saved(farah, /Saved/);
    await tab("/house"); const row = admin.getByRole("row").filter({ hasText: "Weekend Farah" }), room = await row.getByRole("combobox").locator("option").filter({ hasText: "Demo room 1" }).getAttribute("value"); await row.getByRole("combobox").selectOption(room!); await row.getByRole("button", { name: "Set" }).click(); await saved(admin, /1 of 3 beds/);
    await open(farah, `/me/${slug}`); await saved(farah, /Your bed: Demo room 1/);
  });
  const helper = async (role: string) => {
    await tab("/people"); await admin.getByText("Make a helper link, with no account needed").click(); const form = admin.locator("details").filter({ hasText: "Make a helper link" });
    await form.getByLabel("Name").fill(`Helper ${role}`); await form.getByLabel(/^Email/).fill(`helper.${role}@example.com`); await form.getByRole("radio", { name: role }).check(); await form.getByRole("button", { name: "Make link" }).click();
    const text = await form.getByText(/It is shown once/).innerText(), p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage(); say(p); await p.goto(new URL(/\/crew\/[\w-]+/.exec(text)![0], admin.url()).href); await p.getByRole("button", { name: "Start helping" }).click(); await expect(p).toHaveURL(/\/work/); return p;
  };
  const door = await helper("volunteer"), mentor = await helper("mentor"), safety = await helper("safety");
  await move("Happening now");
  await test.step("the door, and dinner by ticket", async () => {
    await door.goto(`/work/${slug}/door`); for (const n of ["farah", "ishan"]) { await door.getByLabel("Find by name").fill(n); await door.getByRole("button", { name: "Check in" }).click(); await expect(door.getByTestId("queued")).toHaveCount(0); }
    await door.getByLabel("Mode").selectOption({ label: "Friday dinner" }); await door.getByLabel("Find by name").fill("farah"); await door.getByRole("button", { name: "Mark meal" }).click(); await expect(door.getByTestId("queued")).toHaveCount(0);
    await tab("/house"); await expect(admin.getByRole("row").filter({ hasText: "Friday dinner" }).getByRole("cell").last()).toHaveText("1");
  });
  await test.step("a team, a pledge, a review and a mentor", async () => {
    await open(farah, `/events/${slug}/team`); await farah.getByLabel("Team name").fill("Net Counters"); await farah.getByRole("button", { name: "Create team" }).click(); await farah.getByLabel("By Sunday we will ship").fill("A net that counts its own faults"); await farah.getByRole("button", { name: "Put it on the wall" }).click(); await saved(farah, /on the wall|Saved/);
    await open(mentor, `/work/${slug}/mentor`); await mentor.getByText("Record a review").click(); await mentor.getByRole("radio", { name: /^Red/ }).check(); await mentor.getByLabel(/What is in the way/).fill("The sensor misses fast balls"); await mentor.getByRole("button", { name: "Save review" }).click(); await saved(mentor, "Stuck on: The sensor misses fast balls");
    await tab("/house"); await saved(admin, "The sensor misses fast balls");
    await tab("/edit/slots"); const add = admin.locator("section").filter({ has: admin.getByRole("heading", { name: "Add a slot" }) }); await add.getByLabel("Mentor").fill("Mentor Example"); await add.getByLabel("Starts").fill(inIndia(Date.now() + 2 * HOUR)); await add.getByRole("button", { name: "Add" }).click(); await saved(admin, /Mentor Example,/);
    await open(farah, `/events/${slug}/live`); const slot = farah.getByRole("listitem").filter({ hasText: "Mentor Example" }); await slot.getByText("Book this slot").click(); await slot.getByLabel("The one question").fill("Which sensor would you use?"); await slot.getByRole("button", { name: "Book" }).click(); await saved(farah, "Your team");
    await open(mentor, `/work/${slug}/mentor`); await saved(mentor, /Which sensor would you use/);
  });
  await test.step("an open table, doubles, news and Wi-Fi", async () => {
    await open(ishan, `/events/${slug}/live`); await saved(ishan, "A net that counts its own faults");
    await ishan.getByLabel("What is it about?").fill("Soldering for people who are scared of it"); await ishan.getByRole("button", { name: "Add my table" }).click(); await saved(ishan, "Soldering for people who are scared of it");
    for (const p of [farah, ishan, kiran, meher]) { await open(p, `/events/${slug}/live`); await p.getByRole("button", { name: "Put me in the draw" }).click(); await expect(p.getByRole("button", { name: "Take me out" })).toBeVisible(); }
    await tab("/house"); await admin.getByLabel(/Wi-Fi name/).fill("TEST-NET"); await admin.getByLabel(/Wi-Fi password/).fill("test-only"); await admin.locator("form").filter({ has: admin.getByLabel(/Wi-Fi name/) }).getByRole("button", { name: "Save" }).click(); await saved(admin, /^Saved/);
    await admin.getByRole("button", { name: "Draw random pairs" }).click(); await saved(admin, /Weekend \w+ and Weekend \w+/); await admin.getByRole("button", { name: "Lost" }).first().click(); await saved(admin, /^Champions: Weekend/);
    await tab("/news"); await admin.getByLabel("Title").fill("Chai is up"); await admin.getByLabel("Message").fill("Café counter, now."); await admin.getByRole("button", { name: "Post" }).click();
    await expect(async () => { await ishan.reload(); await expect(ishan.getByText("Chai is up")).toBeVisible({ timeout: 1500 }); await expect(ishan.getByText("TEST-NET")).toBeVisible({ timeout: 1500 }); }).toPass();
    const visitor = await browser.newPage(); await visitor.goto(`/events/${slug}/live`); await expect(visitor.getByText("Chai is up")).toBeVisible(); await expect(visitor.getByText("TEST-NET")).toHaveCount(0); await visitor.close();
  });
  await test.step("a report reaches the safety contact, and the admin sees only that there is one", async () => {
    await open(farah, `/events/${slug}/live`); await farah.getByRole("radio", { name: "Something is broken or unsafe" }).check(); await farah.getByLabel("What happened?").fill("The back exit is blocked by crates"); await farah.getByRole("button", { name: "Send to the safety contacts" }).click(); await saved(farah, /safety contacts have your report/);
    await open(safety, `/work/${slug}/safety`); await saved(safety, "The back exit is blocked by crates"); await safety.getByLabel("What happened next").fill("Crates moved"); await safety.getByRole("combobox", { name: "Status" }).selectOption("closed"); 
    await tab("/house"); await saved(admin, /1 new report/); expect(await admin.content()).not.toContain("blocked by crates");
    expect((await admin.goto(`/work/${slug}/safety`))!.status(), "admins are not safety contacts").toBe(404);
    await safety.getByRole("button", { name: "Add note" }).click(); await saved(safety, /Crates moved/); await expect(async () => { await tab("/house"); await expect(admin.getByText(/new report/)).toHaveCount(0, { timeout: 1000 }); }).toPass();
  });
  await test.step("the end: a certificate for people who came, also when the door missed one", async () => {
    await move("Ended"); await tab("/people?q=kiran"); await admin.getByRole("button", { name: "They did come" }).click(); await expect(admin.getByRole("button", { name: "They did come" })).toHaveCount(0); expect((await admin.request.get("/api/cron/tick")).ok()).toBe(true);
    await open(farah, `/me/${slug}`); await farah.getByRole("link", { name: "Certificate" }).click(); await saved(farah, "This certificate is real"); await saved(farah, "Weekend Farah");
    const pdf = await farah.request.get(`${new URL(farah.url()).pathname}/pdf`); expect(pdf.headers()["content-type"]).toContain("application/pdf"); expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
    await open(kiran, `/me/${slug}`); await expect(kiran.getByRole("link", { name: "Certificate" })).toBeVisible(); await open(meher, `/me/${slug}`); await expect(meher.getByRole("link", { name: "Certificate" })).toHaveCount(0);
    await open(farah, `/me/${slug}/feedback`); await door.goto(`/work/${slug}/door`); await saved(door, /This event is over/);
  });
  await Promise.all([admin, farah, ishan, kiran, meher, door, mentor, safety].map((p) => p.context().close()));
});
