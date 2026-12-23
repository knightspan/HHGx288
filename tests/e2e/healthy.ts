import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect } from "./kit";
/** No accessibility problems, no sideways scrolling and no errors in the console. */
export async function healthy(page: Page, go: () => Promise<void>) {
  /* The test recorder tries to run its own script inside the email preview, and the browser rightly blocks it. Without the recorder there
     is no message. The check below makes sure no script of ours could be the cause. */
  const recorder = /^Blocked script execution in 'about:srcdoc' because the document's frame is sandboxed/;
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text()) && !recorder.test(m.text())) errors.push(m.text()); });
  await go();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "sideways scroll").toBeLessThanOrEqual(0);
  expect(await page.locator("iframe[sandbox]").evaluateAll((all) => all.filter((f) => /<script|\son\w+\s*=|javascript:/i.test((f as HTMLIFrameElement).srcdoc)).length), "scripts in a preview").toBe(0);
  /* The email preview is a frame that no script may enter, so the checker would wait for it forever. */
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).exclude("iframe[sandbox]").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`)).toEqual([]); expect(errors).toEqual([]);
}
