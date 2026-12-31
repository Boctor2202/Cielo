import { sumFlights, type Totals } from "./totals";
import type { Flight } from "./types";

/** Time a row of the logbook stands for: block time, or the length of a simulator session. */
export const loggedMin = (f: Pick<Flight, "isFstd" | "fstdMin" | "totalMin">) => (f.isFstd ? f.fstdMin : f.totalMin) || 0;

/** Pilot flying or monitoring: only told on flights with a crew of two pilots or more (null elsewhere). */
export const pfOrPm = (f: Pick<Flight, "isFstd" | "multiPilotMin" | "pilotFlying">): "PF" | "PM" | null => (f.isFstd || !(f.multiPilotMin > 0) ? null : f.pilotFlying ? "PF" : "PM");

type Counts = { pilotFlying: boolean; autoLandings?: boolean; takeoffsDay?: number; takeoffsNight?: number; landingsDay?: number; landingsNight?: number };
/**
 * The flight form when pilot flying is switched: the takeoffs and landings follow (none for the pilot monitoring, one
 * each for the pilot flying, by day or night as computed), unless landings are already entered for the pilot flying.
 */
export function withPilotFlying<T extends Counts>(form: T, pilotFlying: boolean): T {
  if (pilotFlying && (form.landingsDay ?? 0) + (form.landingsNight ?? 0) > 0) return { ...form, pilotFlying };
  return { ...form, pilotFlying, autoLandings: true, takeoffsDay: 0, takeoffsNight: 0, landingsDay: 0, landingsNight: 0 };
}

export interface LogbookMonth {
  /** "2026-12" */
  key: string;
  flights: Flight[];
  totals: Totals;
  /** time logged, simulator sessions included */
  loggedMin: number;
  pf: number;
  pm: number;
  /** time logged over the twelve months ending with this one, oldest first */
  trend: { key: string; minutes: number }[];
  /** by date: how many rows, how much time */
  days: Record<string, { rows: number; minutes: number }>;
}

const shift = (key: string, by: number) => {
  const m = Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1 + by;
  return `${String(Math.floor(m / 12)).padStart(4, "0")}-${String((m % 12) + 1).padStart(2, "0")}`;
};

/**
 * The flights shown, month by month in their own order, with what each month and each day add up to.
 * `history`: the flights of the twelve-month chart, when `flights` is narrowed to a month or a year.
 */
export function logbookMonths(flights: readonly Flight[], history: readonly Flight[] = flights): LogbookMonth[] {
  const by = new Map<string, Flight[]>();
  const minutes = new Map<string, number>();
  for (const f of flights) {
    const k = f.date.slice(0, 7);
    const list = by.get(k);
    if (list) list.push(f);
    else by.set(k, [f]);
  }
  for (const f of history) minutes.set(f.date.slice(0, 7), (minutes.get(f.date.slice(0, 7)) ?? 0) + loggedMin(f));
  return [...by].map(([key, list]) => {
    const days: LogbookMonth["days"] = {};
    let pf = 0, pm = 0;
    for (const f of list) {
      const d = (days[f.date] ??= { rows: 0, minutes: 0 });
      d.rows++;
      d.minutes += loggedMin(f);
      const role = pfOrPm(f);
      if (role === "PF") pf++;
      else if (role) pm++;
    }
    return {
      key,
      flights: list,
      totals: sumFlights(list),
      loggedMin: list.reduce((n, f) => n + loggedMin(f), 0),
      pf,
      pm,
      trend: Array.from({ length: 12 }, (_, i) => shift(key, i - 11)).map((k) => ({ key: k, minutes: minutes.get(k) ?? 0 })),
      days,
    };
  });
}

/** The months flown ("01" … "12", in calendar order), in one year ("2026") or in every year (""). */
export const monthsFlown = (flights: readonly Pick<Flight, "date">[], year = ""): string[] =>
  [...new Set(flights.filter((f) => f.date.startsWith(year)).map((f) => f.date.slice(5, 7)))].sort();

/** "08" → "August", "Août", "August", "Agosto". */
export function monthName(mm: string, locale: string): string {
  const s = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(`2024-${mm}-01T00:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
