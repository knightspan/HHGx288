import { expect, it } from "vitest";
import { toCsv } from "../../src/lib/domain/csv";
it("quotes commas, quotes and new lines, and keeps Hindi", () => {
  expect(toCsv([{ a: 'He said "ship, please"', b: "line\ntwo", c: "गुड़गांव", d: null, e: 5 }])).toBe('\uFEFFa,b,c,d,e\r\n"He said ""ship, please""","line\ntwo",गुड़गांव,,5\r\n');
});
it("turns formulas into plain text, and leaves phone numbers and negative amounts alone", () => {
  expect(toCsv([{ a: '=HYPERLINK("x")', b: "+91 98765 43210", c: "-500", d: "@SUM(A1)", e: "-2+3" }]).split("\r\n")[1]).toBe(`"'=HYPERLINK(""x"")",+91 98765 43210,-500,'@SUM(A1),'-2+3`);
});
