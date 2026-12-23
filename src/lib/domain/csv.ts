/* A cell that starts like a formula would run when somebody opens the file in a spreadsheet, so it is made plain text. */
const cell = (v: unknown): string => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d.\s]+$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** The mark at the start tells Excel the file is UTF-8, so Hindi names open correctly. */
export const toCsv = (rows: readonly Record<string, unknown>[], columns = [...new Set(rows.flatMap((r) => Object.keys(r)))]) =>
  `\uFEFF${[columns.map(cell).join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n")}\r\n`;
