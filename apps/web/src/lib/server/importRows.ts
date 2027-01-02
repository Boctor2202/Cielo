/**
 * The short form of a reading: the columns a document fills, named once, then one line per flight. The long form repeats
 * the 29 field names on every flight, empty ones included, and an answer is paid by its length.
 * Anything that does not fit exactly (a cell too many, an impossible time) throws: the part is then read in the long form.
 */
const MINUTES = ["totalMin", "nightMin", "ifrMin", "picMin", "copilotMin", "dualMin", "instructorMin", "multiPilotMin", "xcMin", "fstdMin"] as const;
const COUNTS = ["landingsDay", "landingsNight", "takeoffs", "landings"] as const;
const TIMES = ["out", "off", "on", "in"] as const;
const ENUMS: Record<string, readonly string[]> = { pilotFlying: ["PF", "PM"], function: ["PIC", "PICUS", "SIC", "DUAL", "FI", "FE"] };
export const ROW_COLUMNS = ["date", "dep", "arr", ...TIMES, ...MINUTES, ...COUNTS, "pilotFlying", "registration", "aircraftType", "flightNumber", "function", "picName", "remarks", "fstdType"] as const;

export class RowsError extends Error {}

export const ROWS_RULES = `Format of the flights (it replaces what is said above about absent values):
- "columns": the fields this document gives for at least one flight, each once, "date" first. Leave out every field it never gives.
- "rows": one string per flight, its cells in the order of "columns", separated by "|". Every row has exactly as many cells as there are columns; a cell is left empty when that flight has no value ("2024-05-12|LFPG||06:10"). Never write -1. Replace any "|" inside a text by "/".
- date: YYYY-MM-DD. out, off, on, in: HH:MM. Fields ending in "Min": whole minutes. Landings and takeoffs: whole numbers.
- pilotFlying: PF or PM. function: PIC, PICUS, SIC, DUAL, FI or FE.`;

/** The flights of the short form, with the same fields as the long one (absent values left out). */
export function readRows(columns: string[], rows: string[]): Record<string, string | number>[] {
  if (rows.length && (columns[0] !== "date" || new Set(columns).size !== columns.length)) throw new RowsError("columns");
  return rows.map((row) => {
    const cells = row.split("|");
    if (cells.length !== columns.length) throw new RowsError("cells");
    const leg: Record<string, string | number> = {};
    columns.forEach((c, i) => {
      const v = cells[i]!.trim();
      if (!v) return;
      if ((TIMES as readonly string[]).includes(c)) {
        const m = /^(\d{1,2}):([0-5]\d)$/.exec(v);
        if (!m || Number(m[1]) > 23) throw new RowsError(c);
        leg[c] = `${m[1]!.padStart(2, "0")}:${m[2]}`;
      } else if ((MINUTES as readonly string[]).includes(c) || (COUNTS as readonly string[]).includes(c)) {
        if (!/^\d+$/.test(v)) throw new RowsError(c);
        leg[c] = Number(v);
      } else if (c in ENUMS) {
        if (!ENUMS[c]!.includes(v)) throw new RowsError(c);
        leg[c] = v;
      } else if ((ROW_COLUMNS as readonly string[]).includes(c)) leg[c] = v;
      else throw new RowsError("columns");
    });
    if (typeof leg.date !== "string" || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(leg.date)) throw new RowsError("date");
    return leg;
  });
}
