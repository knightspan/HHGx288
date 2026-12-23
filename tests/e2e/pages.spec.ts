import AxeBuilder from "@axe-core/playwright";
import { expect, HACK, HOUSE, MEETUP, open, test } from "./kit";
const PAGES = ["/", "/events", `/events/${MEETUP}`, `/events/${HACK}`, `/events/${HOUSE}`, `/events/${HOUSE}/apply`, `/events/${MEETUP}/apply`, `/events/${HOUSE}/live`, "/events/demo-hackathon", "/events/demo-hackathon/projects", "/projects/demo-project-5", "/builders", "/builders/demo-1", "/partners", "/venue", "/about", "/faq", "/code-of-conduct", "/privacy", "/terms", "/refunds", "/playbook", "/signin", "/unsubscribe", "/certificates/NOT-REAL"];
test.describe("every public page", () => {
  test.describe.configure({ mode: "parallel" });
  for (const path of PAGES) test(`${path} has no accessibility violations and fits a 390 px screen`, async ({ page }) => {
    const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) errors.push(m.text()); });
    await open(page, path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "sideways scroll").toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`)).toEqual([]); expect(errors).toEqual([]);
  });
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
