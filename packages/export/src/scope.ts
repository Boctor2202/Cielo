import type { Flight } from "@cielo/core";
import { LAYOUTS, type LayoutId } from "./layouts";

/** What part of the logbook an export carries. */
export type ExportScope = "all" | "lastPages" | "last12Months";

export const EXPORT_SCOPES: ExportScope[] = ["all", "lastPages", "last12Months"];
/** "The last pages": how many pages of the paper layout. */
export const LAST_PAGES = 3;

export interface ScopedFlights {
  /** the flights exported, in logbook order */
  flights: Flight[];
  /** the flights before them: their totals are carried forward onto the first exported page */
  before: Flight[];
  /** the number of the first exported page in the whole logbook (last pages only) */
  firstPageNo?: number;
  /** the number of pages of the whole logbook (last pages only) */
  totalPages?: number;
  /** the first day exported (last 12 months only), YYYY-MM-DD */
  since?: string;
}

/** Logbook order: the same as the PDF's (off-block time, else the date). */
export const logbookOrder = (a: Flight, b: Flight) => (a.outUtc ?? a.date).localeCompare(b.outUtc ?? b.date);

/** The same day 12 months earlier (29 February gives 1 March), YYYY-MM-DD. */
export function twelveMonthsBefore(today: string): string {
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y - 1, m - 1, d));
  return t.toISOString().slice(0, 10);
}

/**
 * The flights of an export. The last pages are the real last pages of the paper layout (the same flights, page
 * numbers and carried totals as in the whole logbook); the last 12 months start the same day a year ago.
 */
export function scopeFlights(all: Flight[], scope: ExportScope, opts: { layout?: LayoutId; rowsPerPage?: number; today: string }): ScopedFlights {
  const sorted = all.filter((f) => !f.deletedAt).sort(logbookOrder);
  if (scope === "lastPages") {
    const rows = opts.rowsPerPage ?? LAYOUTS[opts.layout ?? "EASA"].rowsPerPage;
    const totalPages = Math.max(1, Math.ceil(sorted.length / rows));
    const first = Math.max(0, totalPages - LAST_PAGES);
    return { flights: sorted.slice(first * rows), before: sorted.slice(0, first * rows), firstPageNo: first + 1, totalPages };
  }
  if (scope === "last12Months") {
    const since = twelveMonthsBefore(opts.today);
    return { flights: sorted.filter((f) => f.date >= since), before: sorted.filter((f) => f.date < since), since };
  }
  return { flights: sorted, before: [] };
}

/** The period line of the PDF cover, in English like the rest of the logbook. */
export function scopeLabel(s: ScopedFlights, scope: ExportScope, today: string): string {
  if (scope === "lastPages") {
    const last = s.totalPages ?? 1;
    const first = s.firstPageNo ?? 1;
    return first === last ? `Last page (page ${last} of ${last})` : `Last ${last - first + 1} pages (pages ${first}-${last} of ${last})`;
  }
  if (scope === "last12Months") return `Last 12 months (${s.since} to ${today})`;
  return "All time";
}
