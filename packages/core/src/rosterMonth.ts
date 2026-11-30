import type { RosterEvent, RosterEventKind } from "./types";

/**
 * The roster by month: which day a duty belongs to, the 6-week grid of a month (Monday first) and the month's
 * summary (flights, planned block time, days off, standbys, simulators, leave days). Options (tentative) and
 * deleted events are left out of the counts.
 */

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A whole local day (a standby "ON" from 23:00 to 22:59 UTC) belongs to the day it mostly covers; anything else to the day it starts. */
export function rosterDayKey(e: Pick<RosterEvent, "startUtc" | "endUtc">): string {
  const s = Date.parse(e.startUtc);
  const len = Date.parse(e.endUtc) - s;
  return len >= 20 * 3_600_000 ? iso(s + len / 2) : e.startUtc.slice(0, 10);
}

/** The 42 days shown for a month ("2026-12"), from the Monday on or before the 1st. */
export function rosterMonthDays(month: string): string[] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const first = Date.UTC(y, m - 1, 1);
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => iso(first + (i - offset) * DAY));
}

/** The month before or after ("2026-12", +1 → "2027-01"). */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/**
 * The days an event shows on: its day (rosterDayKey), or, for a block of several days (leave from the 31st to the
 * 8th, a week off), every day it covers, so the next month is not left empty.
 */
export function rosterEventDays(e: Pick<RosterEvent, "startUtc" | "endUtc">): string[] {
  const start = Date.parse(e.startUtc);
  const end = Date.parse(e.endUtc);
  if (!(end - start >= 30 * 3_600_000)) return [rosterDayKey(e)];
  const days: string[] = [];
  for (let t = Date.parse(`${e.startUtc.slice(0, 10)}T00:00:00Z`); t < end && days.length < 62; t += DAY) days.push(iso(t));
  return days;
}

/** Events grouped by day, each day in time order (a block of several days on each of its days). */
export function rosterByDay<E extends Pick<RosterEvent, "startUtc" | "endUtc" | "deletedAt">>(events: E[]): Map<string, E[]> {
  const map = new Map<string, E[]>();
  for (const e of [...events].filter((x) => !x.deletedAt).sort((a, b) => a.startUtc.localeCompare(b.startUtc))) {
    for (const k of rosterEventDays(e)) map.set(k, [...(map.get(k) ?? []), e]);
  }
  return map;
}

const PRIORITY: RosterEventKind[] = ["FLIGHT", "DEADHEAD", "SIM", "STANDBY", "GROUND", "OTHER", "LEAVE", "OFF", "REST"];
/** What a day mainly is (a flight beats a standby, which beats a day off), and where it ends (the last arrival). */
export function rosterDayMain(events: Pick<RosterEvent, "kind" | "arrIcao" | "tentative">[]): { kind: RosterEventKind; arrIcao: string | null } | null {
  const firm = events.filter((e) => !e.tentative);
  const list = firm.length ? firm : events;
  if (!list.length) return null;
  const kind = PRIORITY.find((k) => list.some((e) => e.kind === k)) ?? list[0]!.kind;
  const moves = list.filter((e) => (e.kind === "FLIGHT" || e.kind === "DEADHEAD") && e.arrIcao);
  return { kind, arrIcao: moves.length ? moves[moves.length - 1]!.arrIcao ?? null : null };
}

/**
 * The span the roster covers: from its first day to its last (a published roster ends somewhere; nothing is
 * implied beyond it). Null with no event.
 */
export function rosterCoverage(events: Pick<RosterEvent, "startUtc" | "endUtc" | "deletedAt">[]): { from: string; to: string } | null {
  let from: string | null = null;
  let to: string | null = null;
  for (const e of events) {
    if (e.deletedAt) continue;
    const d = rosterEventDays(e);
    if (!from || d[0]! < from) from = d[0]!;
    if (!to || d[d.length - 1]! > to) to = d[d.length - 1]!;
  }
  return from && to ? { from, to } : null;
}

/**
 * A day of the roster with no duty at all (no flight, no standby, nothing): a day off, as crew portals that only
 * publish flights and standbys leave them. Any duty added on that day replaces it (it is never stored).
 */
export function impliedOffDay(day: string, byDay: Map<string, unknown[]>, coverage: { from: string; to: string } | null): boolean {
  return !!coverage && day >= coverage.from && day <= coverage.to && !(byDay.get(day)?.length);
}

export interface RosterMonthSummary {
  flights: number;
  blockMinutes: number;
  offDays: number;
  standbys: number;
  sims: number;
  leaveDays: number;
}

/** The month's figures: flights and their planned block time, standbys and simulators by start day; days off and leave days as calendar days covered within the month. */
export function rosterMonthSummary(events: Pick<RosterEvent, "kind" | "startUtc" | "endUtc" | "deletedAt" | "tentative">[], month: string): RosterMonthSummary {
  const s: RosterMonthSummary = { flights: 0, blockMinutes: 0, offDays: 0, standbys: 0, sims: 0, leaveDays: 0 };
  const off = new Set<string>();
  const leave = new Set<string>();
  for (const e of events) {
    if (e.deletedAt || e.tentative) continue;
    const start = Date.parse(e.startUtc);
    const end = Date.parse(e.endUtc);
    if (e.kind === "OFF" || e.kind === "LEAVE") {
      const set = e.kind === "OFF" ? off : leave;
      // the days covered: a whole-day event counts its main day, a multi-day block each day it touches
      if (end - start < 30 * 3_600_000) {
        const k = rosterDayKey(e);
        if (k.startsWith(month)) set.add(k);
      } else for (let t = Date.parse(`${e.startUtc.slice(0, 10)}T00:00:00Z`); t < end; t += DAY) if (iso(t).startsWith(month)) set.add(iso(t));
      continue;
    }
    if (!rosterDayKey(e).startsWith(month)) continue;
    if (e.kind === "FLIGHT") {
      s.flights++;
      s.blockMinutes += Math.max(0, Math.round((end - start) / 60_000));
    } else if (e.kind === "STANDBY") s.standbys++;
    else if (e.kind === "SIM") s.sims++;
  }
  // the days with nothing on them, within the roster's span, are days off too
  const byDay = rosterByDay(events);
  const cover = rosterCoverage(events);
  for (const d of rosterMonthDays(month)) if (d.startsWith(month) && impliedOffDay(d, byDay, cover)) off.add(d);
  s.offDays = off.size;
  s.leaveDays = leave.size;
  return s;
}
