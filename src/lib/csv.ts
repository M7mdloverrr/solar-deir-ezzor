const cell = (v: unknown) => {
  const s = v == null ? "" : v instanceof Date ? v.toISOString().replace("T", " ").slice(0, 19) : String(v);
  // Neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? "'" + s : s;
  return /[",\n\r;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
/** UTF-8 CSV with BOM so Excel shows Arabic correctly. */
export function toCsv(header: string[], rows: unknown[][]) {
  return "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
