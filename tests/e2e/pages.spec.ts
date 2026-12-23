import AxeBuilder from "@axe-core/playwright";
import { healthy } from "./healthy";
import { expect, HACK, HOUSE, MEETUP, open, test } from "./kit";
const PAGES = ["/", "/events", `/events/${MEETUP}`, `/events/${HACK}`, `/events/${HOUSE}`, `/events/${HOUSE}/apply`, `/events/${MEETUP}/apply`, `/events/${HOUSE}/live`, "/events/demo-hackathon", "/events/demo-hackathon/projects", "/projects/demo-project-5", "/builders", "/builders/demo-1", "/partners", "/venue", "/about", "/faq", "/code-of-conduct", "/privacy", "/terms", "/refunds", "/playbook", "/signin", "/unsubscribe", "/certificates/NOT-REAL"];
test.describe("every public page", () => {
  test.describe.configure({ mode: "parallel" });
  for (const path of PAGES) test(`${path} has no accessibility violations and fits a 390 px screen`, async ({ page }) => {
    await healthy(page, () => open(page, path));
  });
});
test("the main pages fit the smallest phones", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/", "/events", `/events/${HOUSE}`, `/events/${MEETUP}/apply`, "/venue"]) { await open(page, path); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0); }
});
test("the accessibility check does find problems", async ({ page }) => {
  await open(page, "/faq"); await page.evaluate(() => { const i = document.createElement("input"); document.querySelector("main")!.append(i); const g = document.createElement("img"); g.src = "/icon.svg"; document.querySelector("main")!.append(g); });
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual(expect.arrayContaining(["image-alt", "label"]));
});
test("the homepage shows everything without JavaScript, and works from the keyboard", async ({ page, browser }) => {
  const c = await browser.newContext({ javaScriptEnabled: false }), plain = await c.newPage(); await plain.goto("/");
  for (const h of await plain.locator("main h2").all()) expect(await h.evaluate((e) => { let o = 1; for (let x: Element | null = e; x; x = x.parentElement) o = Math.min(o, Number(getComputedStyle(x).opacity)); return o; })).toBe(1);
  await c.close();
  await open(page, "/"); await page.keyboard.press("Tab"); await expect(page.locator(":focus")).toHaveText(/skip/i);
});
test("scrolling pulls the paddles out of the truck and serves the ball down the page", async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" }), page = await c.newPage(); await open(page, "/");
  const paddles = page.locator(".roof-paddle"), ball = page.locator("[data-ball]"), tops = () => paddles.evaluateAll((p) => p.map((x) => x.getBoundingClientRect().top + scrollY)), middle = () => ball.evaluate((b) => { const r = b.getBoundingClientRect(); return r.top + r.height / 2; });
  await expect(paddles).toHaveCount(2); await expect(ball).toHaveCSS("opacity", "0"); const before = await tops();
  await page.evaluate(() => scrollTo({ top: 210, behavior: "instant" })); await expect(ball).toHaveCSS("opacity", "1");
  await expect(async () => { const now = await tops(); expect(now[0]).toBeLessThan(before[0]! - 20); expect(now[1]).toBeLessThan(before[1]! - 20); }).toPass(); expect(await middle()).toBeLessThan(600);
  await page.evaluate(() => scrollTo({ top: 1400, behavior: "instant" })); await expect(async () => expect(await middle()).toBeGreaterThan(800)).toPass();
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await expect(ball).toHaveCSS("opacity", "0"); await expect(async () => expect(Math.abs((await tops())[0]! - before[0]!)).toBeLessThan(2)).toPass();
  await c.close();
  const calm = await browser.newContext({ reducedMotion: "reduce" }), still = await calm.newPage(); await open(still, "/"); await still.evaluate(() => scrollTo(0, 300));
  await expect(still.locator(".roof-paddle").first()).not.toHaveAttribute("transform", /./); await calm.close();
});
