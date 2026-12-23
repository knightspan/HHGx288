import "server-only";
import "regenerator-runtime/runtime"; // The font library needs this to join Devanagari letters.
import fontkit from "@pdf-lib/fontkit";
import { and, eq, isNotNull } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { asSystem } from "../db/client";
import { certificates, events, projects, teamMembers } from "../db/schema";
import { env } from "./env";
import { dateRange } from "./time";

export const getCertificate = (code: string) => asSystem(async (tx) => {
  const [c] = await tx.select({ code: certificates.code, name: certificates.name, profileId: certificates.profileId, eventId: events.id, title: events.title, startsAt: events.startsAt, endsAt: events.endsAt, venueName: events.venueName, venueAddress: events.venueAddress })
    .from(certificates).innerJoin(events, eq(events.id, certificates.eventId)).where(eq(certificates.code, code.toUpperCase()));
  if (!c) return null;
  const [p] = await tx.select({ title: projects.title }).from(teamMembers).innerJoin(projects, eq(projects.teamId, teamMembers.teamId)).where(and(eq(teamMembers.eventId, c.eventId), eq(teamMembers.profileId, c.profileId), isNotNull(projects.submittedAt)));
  const { profileId: _p, eventId: _e, ...safe } = c;
  return { ...safe, project: p?.title ?? null };
});
export type Certificate = NonNullable<Awaited<ReturnType<typeof getCertificate>>>;
export const fontFile = (pkg: "rozha-one" | "mukta", file: string) => readFile(join(process.cwd(), "node_modules/@fontsource", pkg, "files", file));

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const INK = hex("#0A0C2A"), VERM = hex("#C42810"), MARI = hex("#FFB81F"), PEA = hex("#00656B"), IVORY = hex("#FFF6E8");

/** A4 landscape. Painted border, plain words, and a QR code to the page that proves it. */
export async function certificatePdf(c: Certificate): Promise<Uint8Array> {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit); doc.setTitle(`${c.name}: ${c.title}`); doc.setAuthor("Hacker House Gurgaon");
  /* Only the letters in use. The library cannot measure this font's non-breaking space, and embedding the whole font measures every letter. */
  const letters = { subset: true };
  const [display, body, bold, hindi] = await Promise.all([doc.embedFont(await fontFile("rozha-one", "rozha-one-latin-400-normal.woff"), letters), doc.embedFont(await fontFile("mukta", "mukta-latin-400-normal.woff"), letters), doc.embedFont(await fontFile("mukta", "mukta-latin-800-normal.woff"), letters), doc.embedFont(await fontFile("rozha-one", "rozha-one-devanagari-400-normal.woff"), letters)]);
  const W = 841.89, H = 595.28, page = doc.addPage([W, H]);
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: INK }); page.drawRectangle({ x: 16, y: 16, width: W - 32, height: H - 32, color: MARI }); page.drawRectangle({ x: 21, y: 21, width: W - 42, height: H - 42, color: INK });
  const diamond = (x: number, y: number, r: number, color: ReturnType<typeof rgb>) => page.drawSvgPath(`M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`, { x, y, color });
  for (let i = 0, x = 47; x < W - 30; i++, x += 26.7) for (const y of [41, H - 41]) { diamond(x, y, 11, [VERM, PEA, MARI][i % 3]!); diamond(x, y, 4.5, IVORY); }
  for (let i = 0, y = 68; y < H - 55; i++, y += 26.2) for (const x of [41, W - 41]) { diamond(x, y, 11, [PEA, MARI, VERM][i % 3]!); diamond(x, y, 4.5, IVORY); }
  page.drawRectangle({ x: 60, y: 60, width: W - 120, height: H - 120, color: IVORY });
  /* Names print in Latin or Devanagari. In any other script the letters we can print are kept, or the certificate's code is used. */
  const can = (f: PDFFont, t: string) => { const set = new Set(f.getCharacterSet()); return [...t.replace(/\s/gu, " ")].filter((ch) => set.has(ch.codePointAt(0)!)).join("").trim(); };
  const mid = (p: PDFPage, text: string, f: PDFFont, size: number, y: number, color = INK) => { const t = can(f, text); let s = size; while (s > 10 && f.widthOfTextAtSize(t, s) > W - 190) s -= 1; p.drawText(t, { x: (W - f.widthOfTextAtSize(t, s)) / 2, y, size: s, font: f, color }); };
  const heading = (t: string) => (can(display, t) !== t.trim() && can(hindi, t) === t.trim() ? hindi : display);
  mid(page, "Hacker House Gurgaon × Two88", bold, 15, 494, PEA); mid(page, "Ship OK Please", display, 30, 455, VERM);
  mid(page, "This is to say that", body, 15, 412); mid(page, can(heading(c.name), c.name) || `Builder ${c.code}`, heading(c.name), 52, 354); mid(page, "came to", body, 15, 322); mid(page, c.title, heading(c.title), 30, 284);
  mid(page, `${dateRange(c.startsAt, c.endsAt)}. ${c.venueName}, ${c.venueAddress}.`, bold, 14, 256); if (c.project) mid(page, `and shipped ${c.project}`, body, 17, 226, VERM);
  const url = `${env.SITE_URL}/certificates/${c.code}`, qr = await doc.embedPng(await QRCode.toBuffer(url, { margin: 1, width: 300, color: { dark: "#0A0C2A", light: "#FFF6E8" } }));
  page.drawImage(qr, { x: W / 2 - 44, y: 108, width: 88, height: 88 }); mid(page, `Check it: ${url}`, body, 11, 88);
  return doc.save();
}
