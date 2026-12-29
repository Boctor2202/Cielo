import type { ImportedRow } from "./import";
import type { Flight } from "./types";
import type { DuplicateMatch } from "./duplicates";

/**
 * "Check your totals" after reading a logbook file and before saving it: what the file says (its own columns)
 * against what Geardown will record (times worked out from the clock times, the aircraft and the night rules),
 * with every difference row by row, and the rows left out with their reason.
 */
export type CheckField = "total" | "night" | "ifr" | "pic" | "picus" | "copilot" | "dual" | "instructor" | "multiPilot" | "xc" | "landings" | "vfr" | "fstd";

const FLIGHT_KEY: Record<Exclude<CheckField, "landings" | "vfr" | "fstd">, keyof Flight> = {
  total: "totalMin", night: "nightMin", ifr: "ifrMin", pic: "picMin", picus: "picusMin", copilot: "copilotMin",
  dual: "dualMin", instructor: "instructorMin", multiPilot: "multiPilotMin", xc: "xcMin",
};

/** Why a row is worth a look before importing. */
export type RowFlag = "times" | "airport" | Exclude<CheckField, "vfr" | "fstd">;

export interface TotalLine {
  field: CheckField;
  /** sum of the file's column (minutes, or a count for landings); undefined when the file has no such column */
  file?: number;
  /** what Geardown will record, over the same rows */
  geardown: number;
  /** rows where the two differ (file row numbers, as shown in the preview) */
  rows: number[];
}

export type RejectReason = "date" | "route" | "times" | "duplicate" | "other";

export interface ImportCheck {
  lines: TotalLine[];
  rejected: { row: number; reasons: RejectReason[] }[];
  /** rows read and kept */
  kept: number;
  /** rows whose off-block / on-block times do not match the total written in the file (the total is kept) */
  timesToCheck: number[];
  /** rows with an airport code that is not a known airport (kept as written) */
  airportsToCheck: number[];
  /** for each row index (ImportedRow.rowIndex) worth a look, why */
  flags: Record<number, RowFlag[]>;
  /** rows left out as already in the logbook (by row index), with the flight they match */
  duplicateOf: Record<number, DuplicateMatch>;
  /** kept flights that would be saved without an aircraft type, and their registrations (most flown first) */
  noType: { flights: number; registrations: string[] };
}

/** Same minute, or a one-minute rounding (decimal hours in the file). */
const same = (a: number, b: number) => Math.abs(a - b) <= 1;

/**
 * @param rows   the rows read from the file (ImportedRow), in file order
 * @param built  for each kept row, the flight as Geardown would save it (same order as the kept rows)
 * @param duplicates file row indexes skipped as already in the logbook (or twice in the file)
 * @param firstRow  number shown for the first row: 2 in a table (its header is row 1), 1 for flights read from a
 *                  document (a photo, a PDF: flight 1 is the first line of the page)
 */
export function checkImport(rows: ImportedRow[], built: { rowIndex: number; flight: Flight }[], duplicates: number[] = [], firstRow = 2, duplicateOf: Record<number, DuplicateMatch> = {}): ImportCheck {
  const byRow = new Map(built.map((b) => [b.rowIndex, b.flight]));
  const lines: TotalLine[] = [];
  const fileRow = (i: number) => i + firstRow;
  for (const field of Object.keys(FLIGHT_KEY) as (keyof typeof FLIGHT_KEY)[]) {
    let file: number | undefined;
    let geardown = 0;
    const diff: number[] = [];
    for (const r of rows) {
      const f = byRow.get(r.rowIndex);
      // a simulator session's times are session time (its own line below), not flight time
      if (!f || f.isFstd) continue;
      const g = (f[FLIGHT_KEY[field]] as number) || 0;
      geardown += g;
      const v = r.explicit[field as Exclude<keyof ImportedRow["explicit"], "pilotFlying">];
      if (v !== undefined) {
        file = (file ?? 0) + v;
        if (!same(v, g)) diff.push(fileRow(r.rowIndex));
      }
    }
    lines.push({ field, file, geardown, rows: diff });
  }
  // landings: counted from the file's columns when it has them
  let fileLdg: number | undefined;
  let gLdg = 0;
  const ldgDiff: number[] = [];
  for (const r of rows) {
    const f = byRow.get(r.rowIndex);
    if (!f) continue;
    const g = (f.landingsDay || 0) + (f.landingsNight || 0);
    gLdg += g;
    const d = r.input?.landingsDay;
    const n = r.input?.landingsNight;
    if (d !== undefined || n !== undefined) {
      const v = (d ?? 0) + (n ?? 0);
      fileLdg = (fileLdg ?? 0) + v;
      if (v !== g) ldgDiff.push(fileRow(r.rowIndex));
    }
  }
  lines.push({ field: "landings", file: fileLdg, geardown: gLdg, rows: ldgDiff });

  const dup = new Set(duplicates);
  const rejected = rows
    .filter((r) => r.errors.length > 0 || !r.input || dup.has(r.rowIndex))
    .map((r) => ({
      row: fileRow(r.rowIndex),
      reasons: (dup.has(r.rowIndex) ? ["duplicate"] : r.errors.length ? r.errors.map((e) => (e === "date" || e === "route" || e === "times" ? e : "other")) : ["date"]) as RejectReason[],
    }));
  // times that disagree with the written total: the total is kept, the times are worth a look (a misread hour)
  const timesToCheck: number[] = [];
  for (const r of rows) {
    const f = byRow.get(r.rowIndex);
    const written = r.explicit.total;
    if (!f || f.isFstd || written === undefined || !f.outUtc || !f.inUtc) continue;
    const block = Math.round((Date.parse(f.inUtc) - Date.parse(f.outUtc)) / 60_000);
    if (Math.abs(block - written) > 5) timesToCheck.push(fileRow(r.rowIndex));
  }
  const airportsToCheck = rows.filter((r) => byRow.has(r.rowIndex) && r.warnings?.includes("airport")).map((r) => fileRow(r.rowIndex));
  // VFR time (flight time not under IFR) and simulator sessions, for the totals shown before importing
  let vfr = 0;
  let fstd = 0;
  for (const b of built) {
    if (b.flight.isFstd) fstd += b.flight.fstdMin || 0;
    else vfr += Math.max(0, (b.flight.totalMin || 0) - (b.flight.ifrMin || 0));
  }
  lines.push({ field: "vfr", geardown: vfr, rows: [] }, { field: "fstd", geardown: fstd, rows: [] });
  // every reason, row by row (by row index), for the list of flights to check
  const flags: Record<number, RowFlag[]> = {};
  const add = (row: number, f: RowFlag) => {
    const i = row - firstRow;
    (flags[i] ??= []).includes(f) || flags[i]!.push(f);
  };
  for (const l of lines) for (const row of l.rows) if (l.field !== "vfr" && l.field !== "fstd") add(row, l.field);
  for (const row of timesToCheck) add(row, "times");
  for (const row of airportsToCheck) add(row, "airport");
  const untyped = built.filter((b) => !b.flight.isFstd && !b.flight.aircraftTypeIcao && !b.flight.aircraftModel);
  const perReg = new Map<string, number>();
  for (const { flight } of untyped) if (flight.registration) perReg.set(flight.registration, (perReg.get(flight.registration) ?? 0) + 1);
  const noType = { flights: untyped.length, registrations: [...perReg].sort((a, b) => b[1] - a[1]).map(([r]) => r) };
  return { lines, rejected, kept: built.length, timesToCheck, airportsToCheck, flags, duplicateOf, noType };
}

/** The logbook's totals once an import is saved: all time (flights and simulator) and flight time alone. */
export interface TotalsAfterImport {
  /** flight time, now and after */
  flightNow: number;
  flight: number;
  /** simulator time, now and after */
  fstdNow: number;
  fstd: number;
}

/**
 * The logbook's totals after an import: its flights and carried totals, plus the flights and sessions the import
 * adds and the carried totals it brings (those not there yet); flights it updates are counted as they become.
 */
export function totalsAfterImport(
  logbook: Pick<Flight, "id" | "totalMin" | "fstdMin" | "isFstd" | "deletedAt">[],
  balances: { totalMin: number; fstdMin?: number | null; deletedAt?: string | null }[],
  added: Pick<Flight, "totalMin" | "fstdMin" | "isFstd">[],
  newBalances: { totalMin: number; fstdMin?: number | null }[] = [],
  updated: Pick<Flight, "id" | "totalMin" | "fstdMin" | "isFstd">[] = [],
): TotalsAfterImport {
  const sum = (fs: Pick<Flight, "totalMin" | "fstdMin" | "isFstd">[]) =>
    fs.reduce((t, f) => ({ flight: t.flight + (f.isFstd ? 0 : f.totalMin || 0), fstd: t.fstd + (f.isFstd ? f.fstdMin || 0 : 0) }), { flight: 0, fstd: 0 });
  const live = logbook.filter((f) => !f.deletedAt);
  const carried = balances.filter((b) => !b.deletedAt).reduce((t, b) => ({ flight: t.flight + (b.totalMin || 0), fstd: t.fstd + (b.fstdMin || 0) }), { flight: 0, fstd: 0 });
  const now = sum(live);
  const byId = new Map(updated.map((f) => [f.id, f]));
  const after = sum([...live.map((f) => byId.get(f.id) ?? f), ...added]);
  const brought = newBalances.reduce((t, b) => ({ flight: t.flight + (b.totalMin || 0), fstd: t.fstd + (b.fstdMin || 0) }), { flight: 0, fstd: 0 });
  return {
    flightNow: now.flight + carried.flight,
    flight: after.flight + carried.flight + brought.flight,
    fstdNow: now.fstd + carried.fstd,
    fstd: after.fstd + carried.fstd + brought.fstd,
  };
}
