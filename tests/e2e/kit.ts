import { createHash, randomBytes } from "node:crypto";
import { type AddressInfo, connect, createServer, type Socket } from "node:net";
import { type Browser, expect, type Page, test } from "@playwright/test";
import postgres from "postgres";
/* The tests use the site as people do. The database is touched only to sign somebody in, move the clock, or read the inbox. */
export const sql = postgres(process.env.DATABASE_URL!, { max: 2, onnotice: () => {} });
export const base = process.env.E2E_URL ?? "http://localhost:3100";
export const eventId = async (slug: string) => (await sql<{ id: string }[]>`select id from events where slug = ${slug}`)[0]!.id;
export const HOUSE = "hacker-house-march-2027", MEETUP = "builder-meetup-january-2027", HACK = "one-day-hackathon-february-2027";
export async function as(browser: Browser, email: string, o: { width?: number; mode?: "member" | "guest" } = {}): Promise<Page> {
  const token = randomBytes(24).toString("base64url");
  await sql`insert into access_tokens (token_hash, kind, mode, profile_id, verified, expires_at) select ${createHash("sha256").update(token).digest("hex")}, 'session', ${o.mode ?? "member"}, id, true, now() + interval '1 hour' from profiles where email = ${email}`;
  const c = await browser.newContext({ viewport: { width: o.width ?? 1280, height: 900 }, reducedMotion: "reduce", baseURL: base });
  await c.addCookies([{ name: "hh_session", value: token, url: base }]);
  return c.newPage();
}
/** The newest email to somebody, and the link in it. */
export async function mail(to: string, template: string): Promise<{ subject: string; url: string; body: string }> {
  let found: { subject: string; url: string; body: string } | undefined;
  await expect(async () => { [found] = await sql<{ subject: string; url: string; body: string }[]>`select subject, action_url as url, body from email_log where to_email = ${to} and template = ${template} order by created_at desc limit 1`; expect(found, `${template} email to ${to}`).toBeTruthy(); }).toPass({ timeout: 10_000 });
  return found!;
}
/** Waits until the real page has replaced its loading placeholder and React has taken over, so a check never looks at an empty page and a click is never lost. */
export async function open(page: Page, path: string) {
  await page.goto(path); await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => { const h = document.querySelector("h1"); return !!h && !document.querySelector("[data-loading]") && [...document.querySelectorAll("form"), h].every((x) => Object.keys(x).some((k) => k.startsWith("__react"))); });
}
/** A link to the server that can really be cut. The browser's own "offline" switch does not cover service workers. */
export async function link(): Promise<{ url: string; cut: () => void; mend: () => void; close: () => void }> {
  const target = new URL(base), open = new Set<Socket>(); let up = true;
  const server = createServer((a) => {
    if (!up) { a.destroy(); return; }
    const b = connect(Number(target.port), "localhost"); for (const s of [a, b]) { open.add(s); s.on("error", () => s.destroy()); s.on("close", () => { open.delete(s); a.destroy(); b.destroy(); }); }
    a.pipe(b); b.pipe(a);
  });
  await new Promise<void>((r) => server.listen(0, r));
  return { url: `http://localhost:${(server.address() as AddressInfo).port}`, cut: () => { up = false; for (const s of open) s.destroy(); }, mend: () => { up = true; }, close: () => { up = false; for (const s of open) s.destroy(); server.close(); } };
}
export const say = (page: Page) => page.on("dialog", (d) => void d.accept());
export { expect, test };
