import type { DutyPeriod } from "./ftl";
import type { Flight, RosterEvent } from "./types";

/**
 * What the iPhone home screen widgets show, and when it changes. A widget cannot run the app: it is handed a series of
 * dated entries, so that « next duty » and « in 12 days » stay right for two weeks without opening Geardown.
 */
export const WIDGET_DAYS = 14;
const DAY = 86_400_000;

/** The instants at which a widget must change: now, each midnight UTC and each duty that begins. */
export function widgetMoments(now: number, dutyStarts: readonly number[], days = WIDGET_DAYS, max = 60): number[] {
  const end = now + days * DAY;
  const out = new Set<number>([now]);
  for (let m = (Math.floor(now / DAY) + 1) * DAY; m <= end; m += DAY) out.add(m);
  for (const s of dutyStarts) if (s > now && s <= end) out.add(s);
  return [...out].sort((a, b) => a - b).slice(0, max);
}

/** The duties still ahead at that instant, soonest first. */
export const dutiesAhead = <T extends { at: number }>(duties: readonly T[], at: number, n = 2): T[] =>
  duties.filter((d) => d.at > at).sort((a, b) => a.at - b.at).slice(0, n);

/**
 * The words of a duty that is not a flight: its title, unless it is a bare roster code ("ON", "SBY", "RES"), which says
 * nothing without the roster around it; the kind of duty then stands for it.
 */
export function widgetDutyName(title: string | undefined, kind: string): string {
  const t = (title ?? "").trim();
  return !t || /^(\d*ON|SBY|STBY|RES|RSV|SIM|GND|[A-Z]{1,2}\d?)$/i.test(t) ? kind : t;
}

export interface WidgetDue {
  label: string;
  /** days left at that instant; negative once expired */
  days: number;
  level: "ok" | "soon" | "late";
}
/** Deadlines (documents and recencies), soonest first; one expired for more than 30 days is no longer shown. */
export function widgetDues(items: readonly { label: string; until: string }[], at: number, n = 3): WidgetDue[] {
  const today = Math.floor(at / DAY);
  return items
    .map(({ label, until }) => ({ label, days: Math.floor(Date.parse(until.slice(0, 10)) / DAY) - today }))
    .filter((d) => Number.isFinite(d.days) && d.days >= -30)
    .sort((a, b) => a.days - b.days)
    .slice(0, n)
    .map((d) => ({ ...d, level: d.days < 0 ? "late" : d.days <= 30 ? "soon" : "ok" }));
}

const isoDay = (at: number) => new Date(at).toISOString().slice(0, 10);

export interface WidgetDay {
  /** the day, 00:00 UTC */
  at: number;
  kind: "FLIGHT" | "STANDBY" | "SIM" | "GROUND" | "OFF" | "NONE";
  /** airports of the day in order ("LFPO", "LFMN", "LFPO"), or the event's title */
  route: string[];
  title?: string;
  /** first report (or start) of the day */
  start?: number;
}
/** The one airport that sums up a day of flying: the last one, or the last away from base when the day ends where it began. */
export const widgetDayPlace = (route: readonly string[]): string | undefined => {
  const last = route.at(-1);
  return last !== route[0] ? last : ([...route].reverse().find((a) => a !== last) ?? last);
};
const DAY_RANK: Record<string, WidgetDay["kind"]> = { FLIGHT: "FLIGHT", DEADHEAD: "FLIGHT", SIM: "SIM", GROUND: "GROUND", STANDBY: "STANDBY", OFF: "OFF", REST: "OFF", LEAVE: "OFF" };
const RANK: WidgetDay["kind"][] = ["FLIGHT", "SIM", "GROUND", "STANDBY", "OFF"];
/** The roster day by day (UTC) from that instant: what each day holds, the most demanding event first. */
export function widgetWeek(events: readonly RosterEvent[], at: number, days = 7): WidgetDay[] {
  const live = events.filter((e) => !e.deletedAt && DAY_RANK[e.kind]).sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  const first = Math.floor(at / DAY) * DAY;
  return Array.from({ length: days }, (_, i) => {
    const from = first + i * DAY;
    // a flight belongs to the day it leaves; a day off, a standby or a course to every day it covers
    const today = live.filter((e) => {
      const s = Date.parse(e.startUtc);
      return s >= from && s < from + DAY ? true : DAY_RANK[e.kind] !== "FLIGHT" && s < from && Date.parse(e.endUtc) > from;
    });
    const kind = RANK.find((k) => today.some((e) => DAY_RANK[e.kind] === k));
    if (!kind) return { at: from, kind: "NONE", route: [] };
    const of = today.filter((e) => DAY_RANK[e.kind] === kind);
    const route: string[] = [];
    if (kind === "FLIGHT") for (const e of of) for (const a of [e.depIcao, e.arrIcao]) if (a && route.at(-1) !== a) route.push(a);
    const start = Date.parse(of[0]!.reportUtc ?? of[0]!.startUtc);
    return { at: from, kind, route, ...(of[0]!.title ? { title: of[0]!.title } : {}), ...(kind !== "OFF" && start >= from - DAY / 2 ? { start } : {}) };
  });
}

/** Block hours of the last months, oldest first, the current one last ("2026-12"). Simulators are left out. */
export function widgetMonths(flights: readonly Flight[], today: string, n = 12): { month: string; min: number }[] {
  const y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
  const out = Array.from({ length: n }, (_, i) => ({ month: new Date(Date.UTC(y, m - n + 1 + i, 1)).toISOString().slice(0, 7), min: 0 }));
  const by = new Map(out.map((x) => [x.month, x]));
  for (const f of flights) {
    const x = f.deletedAt || f.isFstd || f.date > today ? undefined : by.get(f.date.slice(0, 7));
    if (x) x.min += f.totalMin;
  }
  return out;
}

/**
 * The duties the flight-time margins count at that instant: those logged, then those of the roster that have ended
 * since. Without the latter, a margin read in a week, the app not opened, would be too generous.
 */
export function widgetFtlDuties(logged: readonly DutyPeriod[], rostered: readonly DutyPeriod[], at: number): DutyPeriod[] {
  const last = logged.reduce((m, d) => (d.releaseUtc > m ? d.releaseUtc : m), "");
  return [...logged, ...rostered.filter((d) => d.reportUtc >= last && Date.parse(d.releaseUtc) <= at)];
}
/** The day a widget's entry stands for. */
export const widgetToday = isoDay;
