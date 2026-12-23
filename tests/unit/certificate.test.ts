import { decodePDFRawStream, PDFDocument, PDFRawStream } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { certificatePdf } = await import("@/lib/certificate");
const base = { code: "HH-TEST1234", title: "Hacker House Gurgaon", startsAt: new Date("2027-03-12T12:30:00Z"), endsAt: new Date("2027-03-14T12:30:00Z"), venueName: "Two88", venueAddress: "288, Sector 45, Gurugram", project: "Kitchen Referee" };
const decodeSafely = (o: PDFRawStream) => { try { return decodePDFRawStream(o).decode(); } catch { return new Uint8Array(); } };
describe("certificate PDF", () => {
  it.each([["a plain name", "Asha Rao"], ["accents and an apostrophe", "Zoë D’Souza-Núñez"], ["a non-breaking space", "Asha\u00a0Rao"], ["a name in Devanagari", "आशा राव"], ["a very long name", "Venkata Subrahmanya Satyanarayana Raghavendra Chakravarthy Somayajulu"]])("is one page for %s", async (_, name) => {
    const doc = await PDFDocument.load(await certificatePdf({ ...base, name })); expect(doc.getPageCount()).toBe(1); expect(doc.getTitle()).toContain(name);
  });
  it("prints a Hindi name in Devanagari instead of falling back to the code", async () => {
    /* Each embedded font lists the letters it draws. U+0936 is श. */
    const doc = await PDFDocument.load(await certificatePdf({ ...base, name: "प्रियंका शर्मा" })), text = doc.context.enumerateIndirectObjects().map(([, o]) => (o instanceof PDFRawStream ? Buffer.from(decodeSafely(o)).toString("latin1") : "")).filter((t) => t.includes("beginbfchar")).join("\n");
    expect(text.toUpperCase()).toContain("0936");
  });
});
