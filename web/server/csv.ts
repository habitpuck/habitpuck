// Tables for spreadsheets and other programs, see "Formats and versions" in contract/data.md.

type Value = string | number | boolean | null;

function cell(v: Value): string {
  if (v === null) return '';
  // Every program can add up 1 and 0, and not all of them know true.
  if (typeof v === 'boolean') return String(+v);
  if (typeof v === 'number') return String(v);
  // Spreadsheets run what starts like a formula. Names come from people, so those get a quote in front.
  const safe = /^[=+\-@\t]/.test(v) ? `'${v}` : v;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export const asCsv = <T extends object>(fields: (keyof T & string)[], rows: T[]) =>
  `${[fields.join(','), ...rows.map((row) => fields.map((f) => cell(row[f] as Value)).join(','))].join('\n')}\n`;
