// Sleep and fatigue: where the pilot's body clock stands, when to sleep on a layover, how long it takes to
// readjust after a rotation, and what weighed on the last seven days.
//
// Guidance only, after the principles of fatigue risk management (EASA): it does not replace the pilot's own
// judgement nor the operator's FRM, and makes no medical prediction. There is no fatigue score on purpose.
//
// The body clock model is deliberately simple: the body stays on the time of the place it is used to for the
// first 24 h somewhere else, then moves toward local time by about 1 h 30 a day westward (a later clock is
// easier) and 1 h a day eastward.

import { dutyPeriodsFromRoster, DEFAULT_FTL_SETTINGS, type DutyPeriod, type FtlSettings } from "./ftl";
import { zoneOffsetMin } from "./timezones";
import type { RosterEvent } from "./types";

const H = 3_600_000;
/** hours spent at the first known airport when the roster starts away from base */
const UNKNOWN_STAY_H = 48;
const MIN = 60_000;
const DAY_MIN = 1440;

/** The window of circadian low (WOCL), body time: 02:00 to 05:59. */
export const WOCL_FROM_MIN = 2 * 60;
export const WOCL_TO_MIN = 6 * 60;
/** Days on the ground before the body starts to follow local time. */
const ADAPT_LAG_H = 24;
/** Minutes of body clock moved per day, westward and eastward. */
export const ADAPT_WEST_MIN_PER_DAY = 90;
export const ADAPT_EAST_MIN_PER_DAY = 60;
/** Below this time on the ground, the advice is to stay on base time. */
const STAY_ON_BASE_BELOW_H = 48;
/** The body's night (8 h), in the time the body is on. */
const NIGHT_FROM_MIN = 23 * 60;
const NIGHT_LEN_MIN = 8 * 60;
/** Time from release to being in bed (transport, hotel), and from waking up to the next report. */
const BED_AFTER_RELEASE_MIN = 60;
export const WAKE_BEFORE_REPORT_MIN = 120;
const NAP_MIN = 90;
const MIN_SLEEP_MIN = 180;

export interface FatigueOptions {
  /** IANA zone of an airport */
  timezoneOf: (icao: string) => string | undefined;
  /** FTL settings (home base, home time zone, report and release times) */
  settings?: FtlSettings;
}

const iso = (ms: number) => new Date(ms).toISOString();
const wrap = (min: number) => ((min % DAY_MIN) + DAY_MIN) % DAY_MIN;
/** A difference of offsets brought into −12 h…+12 h. */
const wrapDiff = (min: number) => {
  const w = wrap(min + 720) - 720;
  return w === -720 ? 720 : w;
};

/** Minute of the day (0–1439) of an instant on a clock with this UTC offset. */
export function clockMinute(atIso: string, offsetMin: number): number {
  const ms = Date.parse(atIso);
  return wrap(Math.floor(ms / MIN) + offsetMin);
}

/** "06:30" from a minute of the day. */
export const minuteLabel = (m: number) => `${String(Math.floor(wrap(m) / 60)).padStart(2, "0")}:${String(Math.round(wrap(m)) % 60).padStart(2, "0")}`;

/** Days the body needs to make up a shift (local minus body, minutes): 0 under 45 minutes. */
export function readjustDays(shiftMin: number): number {
  if (Math.abs(shiftMin) < 45) return 0;
  return Math.ceil(Math.abs(shiftMin) / (shiftMin > 0 ? ADAPT_EAST_MIN_PER_DAY : ADAPT_WEST_MIN_PER_DAY));
}

// ---------------------------------------------------------------- body clock

interface Move {
  dep: string;
  arr: string;
  startUtc: string;
  endUtc: string;
}

function movesOf(events: RosterEvent[]): Move[] {
  return events
    .filter((e) => !e.deletedAt && !e.tentative && (e.kind === "FLIGHT" || e.kind === "DEADHEAD") && e.depIcao && e.arrIcao && e.startUtc && e.endUtc)
    .map((e) => ({ dep: e.depIcao!.toUpperCase(), arr: e.arrIcao!.toUpperCase(), startUtc: e.startUtc, endUtc: e.endUtc }))
    .sort((a, b) => a.startUtc.localeCompare(b.startUtc));
}

export interface BodyClock {
  /** UTC offset the body runs on, minutes */
  bodyOffsetMin: number;
  /** UTC offset where the pilot is, minutes */
  localOffsetMin: number;
  /** where the pilot is (last arrival), when known */
  airportIcao?: string;
  zone: string;
  /** local minus body, minutes: positive, the local clock is ahead (the body must advance, eastward) */
  shiftMin: number;
  /** the body is still on home time (within 30 minutes) */
  onHomeTime: boolean;
  /** UTC offset of home, minutes */
  homeOffsetMin: number;
}

/** A body clock walker over the roster's moves. */
function bodyWalker(events: RosterEvent[], opts: FatigueOptions) {
  const { base, zone: home } = homeOf(events, opts);
  const moves = movesOf(events);
  const zoneOf = (icao: string | undefined) => (icao && opts.timezoneOf(icao)) || home;
  const offset = (zone: string, ms: number) => zoneOffsetMin(zone, new Date(ms));

  /** body clock at an instant: walks the three weeks before it */
  return (atIso: string): BodyClock => {
    const at = Date.parse(atIso);
    const from = at - 21 * 24 * H;
    const before = moves.filter((m) => Date.parse(m.startUtc) < at && Date.parse(m.endUtc) > from);
    // three weeks before, the body is on base time; the pilot is at the departure of the first move
    // in the window (else at base) and has been adapting to it from then on
    let icao: string | undefined = before[0]?.dep ?? base;
    let zone = before[0] ? zoneOf(before[0].dep) : home;
    let body = offset(home, from);
    // the roster starts away from base: the trip out is unknown, take a usual layover (48 h) rather than three weeks there
    let groundFrom = before[0] && base && before[0].dep !== base ? Math.max(from, Date.parse(before[0].startUtc) - UNKNOWN_STAY_H * H) : from;
    const stay = (until: number) => {
      const local = offset(zone, until);
      const diff = wrapDiff(local - body);
      const hours = (until - groundFrom) / H - ADAPT_LAG_H;
      if (diff === 0 || hours <= 0) return;
      const rate = diff > 0 ? ADAPT_EAST_MIN_PER_DAY : ADAPT_WEST_MIN_PER_DAY;
      const moved = Math.min(Math.abs(diff), (rate * hours) / 24);
      body = wrapDiff(body + Math.sign(diff) * moved);
    };
    for (const m of before) {
      stay(Date.parse(m.startUtc));
      if (Date.parse(m.endUtc) > at) {
        // in the air: the place is the departure until landing
        groundFrom = at;
        break;
      }
      icao = m.arr;
      zone = zoneOf(m.arr);
      groundFrom = Date.parse(m.endUtc);
    }
    if (groundFrom < at) stay(at);
    const localOffsetMin = offset(zone, at);
    const homeOffsetMin = offset(home, at);
    const bodyOffsetMin = Math.round(body);
    return {
      bodyOffsetMin,
      localOffsetMin,
      airportIcao: icao,
      zone,
      shiftMin: wrapDiff(localOffsetMin - bodyOffsetMin),
      onHomeTime: Math.abs(wrapDiff(bodyOffsetMin - homeOffsetMin)) < 30,
      homeOffsetMin,
    };
  };
}

/** Where the body clock stands at an instant, from the roster's flights and positionings. */
export function bodyClock(events: RosterEvent[], atIso: string, opts: FatigueOptions): BodyClock {
  return bodyWalker(events, opts)(atIso);
}

/** Minutes of a span [from, to) that fall in the WOCL of a clock with this offset. */
export function woclOverlapMin(fromIso: string, toIso: string, offsetMin: number): number {
  let total = 0;
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  // start of the body day containing `from`
  const dayStart = from - clockMinute(fromIso, offsetMin) * MIN;
  for (let d = dayStart - DAY_MIN * MIN; d < to; d += DAY_MIN * MIN) {
    const a = Math.max(from, d + WOCL_FROM_MIN * MIN);
    const b = Math.min(to, d + WOCL_TO_MIN * MIN);
    if (b > a) total += (b - a) / MIN;
  }
  return Math.round(total);
}

// ---------------------------------------------------------------- duties

export interface DutyFatigue {
  /** report time on the body clock, minute of the day */
  reportBodyMin: number;
  releaseBodyMin: number;
  bodyOffsetMin: number;
  /** report before 06:00 body time (and not already a night duty) */
  earlyStart: boolean;
  /** the duty runs through the body's 02:00–05:59 */
  inWocl: boolean;
  woclMin: number;
}

function dutyFatigueAt(reportUtc: string, releaseUtc: string, walk: (iso: string) => BodyClock): DutyFatigue {
  const b = walk(reportUtc);
  const reportBodyMin = clockMinute(reportUtc, b.bodyOffsetMin);
  const woclMin = woclOverlapMin(reportUtc, releaseUtc, b.bodyOffsetMin);
  return {
    reportBodyMin,
    releaseBodyMin: clockMinute(releaseUtc, b.bodyOffsetMin),
    bodyOffsetMin: b.bodyOffsetMin,
    earlyStart: reportBodyMin >= WOCL_FROM_MIN && reportBodyMin < WOCL_TO_MIN,
    inWocl: woclMin > 0,
    woclMin,
  };
}

/** Body time and circadian low of one duty (report → release). */
export function dutyFatigue(events: RosterEvent[], reportUtc: string, releaseUtc: string, opts: FatigueOptions): DutyFatigue {
  return dutyFatigueAt(reportUtc, releaseUtc, bodyWalker(events, opts));
}

// ---------------------------------------------------------------- layovers

export interface SleepWindow {
  kind: "sleep" | "nap";
  fromUtc: string;
  toUtc: string;
}

export interface LayoverSleepPlan {
  id: string;
  airportIcao: string;
  zone: string;
  /** end of the duty that lands there, and report of the one that leaves */
  releaseUtc: string;
  nextReportUtc: string;
  nextReleaseUtc: string;
  groundMin: number;
  /** body clock at release */
  bodyOffsetMin: number;
  localOffsetMin: number;
  homeOffsetMin: number;
  shiftMin: number;
  /** stay on base time (short layover) or move to local time */
  strategy: "base" | "local";
  sleeps: SleepWindow[];
  nap?: SleepWindow;
  /** latest time to wake up for the next report */
  wakeByUtc: string;
  /** the next duty, on the body clock */
  nextDuty: DutyFatigue;
  /** bright light: seek it after waking, avoid it before bed */
  light?: { seekFromUtc: string; seekToUtc: string; avoidFromUtc: string; avoidToUtc: string };
}

function baseOf(duties: DutyPeriod[], settings: FtlSettings): string | undefined {
  if (settings.homeBaseIcao) return settings.homeBaseIcao.toUpperCase();
  const count = new Map<string, number>();
  for (const d of duties) if (d.startIcao) count.set(d.startIcao.toUpperCase(), (count.get(d.startIcao.toUpperCase()) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * The pilot's home for the body clock: the base of the profile, else the airport most duties leave from,
 * and its time zone (else the FTL reference zone). Sleep advice is reckoned from there.
 */
export function homeOf(events: RosterEvent[], opts: FatigueOptions): { base?: string; zone: string } {
  const settings = opts.settings ?? DEFAULT_FTL_SETTINGS;
  const live = events.filter((e) => !e.deletedAt && !e.tentative);
  const base = baseOf(dutyPeriodsFromRoster(live, settings).filter((d) => d.kind === "FDP"), settings);
  return { base, zone: (base && opts.timezoneOf(base)) || settings.homeTimezone };
}

/** The body's nights (23:00 → 07:00 on a clock with this offset) that overlap a span. */
function nightsIn(from: number, to: number, offsetMin: number): [number, number][] {
  const out: [number, number][] = [];
  const startMin = clockMinute(iso(from), offsetMin);
  let n = from - startMin * MIN + NIGHT_FROM_MIN * MIN - DAY_MIN * MIN;
  for (; n < to; n += DAY_MIN * MIN) {
    const a = Math.max(from, n);
    const b = Math.min(to, n + NIGHT_LEN_MIN * MIN);
    if (b > a) out.push([a, b]);
  }
  return out;
}

/**
 * Sleep plans for the roster's layovers (a duty that ends away from base followed by one that leaves from there,
 * 8 h to 7 days later), from a given instant on: those not over yet.
 */
export function layoverSleepPlans(events: RosterEvent[], nowIso: string, opts: FatigueOptions, limit = 6): LayoverSleepPlan[] {
  const settings = opts.settings ?? DEFAULT_FTL_SETTINGS;
  const live = events.filter((e) => !e.deletedAt && !e.tentative);
  const duties = dutyPeriodsFromRoster(live, settings).filter((d) => d.kind === "FDP");
  const base = baseOf(duties, settings);
  const walk = bodyWalker(live, opts);
  const out: LayoverSleepPlan[] = [];
  for (let i = 0; i < duties.length - 1 && out.length < limit; i++) {
    const d = duties[i]!;
    const n = duties[i + 1]!;
    const at = d.endIcao?.toUpperCase();
    if (!at || at === base || n.startIcao?.toUpperCase() !== at) continue;
    const release = Date.parse(d.releaseUtc);
    const report = Date.parse(n.reportUtc);
    const groundMin = (report - release) / MIN;
    if (groundMin < 8 * 60 || groundMin > 7 * DAY_MIN) continue;
    if (n.reportUtc <= nowIso) continue;
    out.push(planLayover(`${d.id}|${n.id}`, at, d, n, walk, opts));
  }
  return out;
}

function planLayover(id: string, at: string, d: DutyPeriod, n: DutyPeriod, walk: (iso: string) => BodyClock, opts: FatigueOptions): LayoverSleepPlan {
  const settings = opts.settings ?? DEFAULT_FTL_SETTINGS;
  const release = Date.parse(d.releaseUtc);
  const report = Date.parse(n.reportUtc);
  const groundMin = Math.round((report - release) / MIN);
  const b = walk(d.releaseUtc);
  const zone = opts.timezoneOf(at) ?? b.zone;
  const strategy: "base" | "local" = groundMin < STAY_ON_BASE_BELOW_H * 60 || Math.abs(b.shiftMin) < 60 ? "base" : "local";
  const earliest = release + BED_AFTER_RELEASE_MIN * MIN;
  const wake = report - WAKE_BEFORE_REPORT_MIN * MIN;
  const sleeps: SleepWindow[] = [];
  if (wake > earliest) {
    const ref = strategy === "base" ? b.bodyOffsetMin : b.localOffsetMin;
    for (const [a, z] of nightsIn(earliest, wake, ref)) if (z - a >= MIN_SLEEP_MIN * MIN) sleeps.push({ kind: "sleep", fromUtc: iso(a), toUtc: iso(z) });
    if (!sleeps.length) {
      // no body night fits: sleep as close as possible to the next duty
      const a = Math.max(earliest, wake - NIGHT_LEN_MIN * MIN);
      if (wake - a >= 60 * MIN) sleeps.push({ kind: "sleep", fromUtc: iso(a), toUtc: iso(wake) });
    }
  }
  const nextDuty = dutyFatigueAt(n.reportUtc, n.releaseUtc, walk);
  let nap: SleepWindow | undefined;
  const lastEnd = sleeps.length ? Date.parse(sleeps[sleeps.length - 1]!.toUtc) : earliest;
  if (nextDuty.inWocl && wake - lastEnd >= 3 * H) {
    const to = wake - 60 * MIN;
    const from = Math.max(to - NAP_MIN * MIN, lastEnd + 2 * H);
    if (to - from >= 30 * MIN) nap = { kind: "nap", fromUtc: iso(from), toUtc: iso(to) };
  }
  let light: LayoverSleepPlan["light"];
  const main = sleeps[0];
  if (main && Math.abs(b.shiftMin) >= 120) {
    const s = Date.parse(main.fromUtc);
    const e = Date.parse(main.toUtc);
    light = { seekFromUtc: iso(e), seekToUtc: iso(Math.min(e + 3 * H, report)), avoidFromUtc: iso(Math.max(s - 3 * H, release)), avoidToUtc: iso(s) };
  }
  return {
    id,
    airportIcao: at,
    zone,
    releaseUtc: d.releaseUtc,
    nextReportUtc: n.reportUtc,
    nextReleaseUtc: n.releaseUtc,
    groundMin,
    bodyOffsetMin: b.bodyOffsetMin,
    localOffsetMin: b.localOffsetMin,
    homeOffsetMin: b.homeOffsetMin,
    shiftMin: b.shiftMin,
    strategy,
    sleeps,
    nap,
    wakeByUtc: iso(wake),
    nextDuty,
    light,
  };
}

// ---------------------------------------------------------------- recovery and the week

export interface Recovery {
  /** local minus body now, minutes */
  shiftMin: number;
  /** days still needed to be back on local time (0: in step) */
  days: number;
  /** the body must advance (eastward) or go later (westward) */
  direction?: "east" | "west";
  /** last landing back at base, if any in the last three weeks */
  backAtBaseUtc?: string;
  /** the largest shift between body and local time during the last trip, minutes */
  tripShiftMin: number;
}

/** How far the body clock is from local time now, and how many days it still needs. */
export function recovery(events: RosterEvent[], nowIso: string, opts: FatigueOptions): Recovery {
  const settings = opts.settings ?? DEFAULT_FTL_SETTINGS;
  const live = events.filter((e) => !e.deletedAt && !e.tentative);
  const walk = bodyWalker(live, opts);
  const b = walk(nowIso);
  const duties = dutyPeriodsFromRoster(live, settings).filter((d) => d.kind === "FDP");
  const base = baseOf(duties, settings);
  const moves = movesOf(live).filter((m) => m.endUtc <= nowIso && Date.parse(m.endUtc) > Date.parse(nowIso) - 21 * 24 * H);
  const back = [...moves].reverse().find((m) => m.arr === base);
  let tripShiftMin = 0;
  if (back) {
    // the trip: from the last departure from base before that landing
    const idx = moves.indexOf(back);
    let start = idx;
    while (start > 0 && moves[start]!.dep !== base) start--;
    for (let i = start; i <= idx; i++) {
      const s = walk(moves[i]!.endUtc).shiftMin;
      if (Math.abs(s) > Math.abs(tripShiftMin)) tripShiftMin = s;
    }
  }
  const days = readjustDays(b.shiftMin);
  return {
    shiftMin: b.shiftMin,
    days,
    direction: days ? (b.shiftMin > 0 ? "east" : "west") : undefined,
    backAtBaseUtc: back?.endUtc,
    tripShiftMin,
  };
}

export interface FatigueDay {
  /** the body's day, YYYY-MM-DD */
  date: string;
  /** duties on the body clock that day, minutes of the day */
  duties: { fromMin: number; toMin: number; earlyStart: boolean; inWocl: boolean }[];
}

export interface FatigueWeek {
  fromUtc: string;
  toUtc: string;
  /** reports between 02:00 and 05:59 body time */
  earlyStarts: number;
  /** duties running through the body's 02:00–05:59 (other than early starts) */
  woclDuties: number;
  /** hours of time zones crossed (sum of each move's change of offset) */
  zonesCrossedH: number;
  /** shortest rest between two duties of the week, minutes */
  shortestRestMin?: number;
  duties: number;
  days: FatigueDay[];
}

/** What weighed on the last `days` days (7 by default), on the body clock. */
export function fatigueWeek(events: RosterEvent[], nowIso: string, opts: FatigueOptions, days = 7): FatigueWeek {
  const settings = opts.settings ?? DEFAULT_FTL_SETTINGS;
  const live = events.filter((e) => !e.deletedAt && !e.tentative);
  const walk = bodyWalker(live, opts);
  const to = Date.parse(nowIso);
  const from = to - days * 24 * H;
  const all = dutyPeriodsFromRoster(live, settings).filter((d) => d.kind === "FDP");
  const inWeek = all.filter((d) => Date.parse(d.reportUtc) >= from && Date.parse(d.reportUtc) < to);
  const home = homeOf(live, opts).zone;
  const homeOffset = zoneOffsetMin(home, new Date(to));
  const dayList: FatigueDay[] = [];
  const dayOf = (ms: number) => iso(ms + homeOffset * MIN).slice(0, 10);
  for (let i = days - 1; i >= 0; i--) dayList.push({ date: dayOf(to - i * 24 * H), duties: [] });
  let earlyStarts = 0;
  let woclDuties = 0;
  let shortestRestMin: number | undefined;
  for (const d of inWeek) {
    const f = dutyFatigueAt(d.reportUtc, d.releaseUtc, walk);
    if (f.earlyStart) earlyStarts++;
    else if (f.inWocl) woclDuties++;
    // place it on the body days it spans
    const r = Date.parse(d.reportUtc);
    const e = Date.parse(d.releaseUtc);
    const dayStart = r - clockMinute(d.reportUtc, f.bodyOffsetMin) * MIN;
    for (let s = dayStart; s < e; s += DAY_MIN * MIN) {
      const a = Math.max(r, s);
      const b = Math.min(e, s + DAY_MIN * MIN);
      if (b <= a) continue;
      const date = iso(s + f.bodyOffsetMin * MIN + 12 * H).slice(0, 10);
      const day = dayList.find((x) => x.date === date);
      day?.duties.push({ fromMin: Math.round((a - s) / MIN), toMin: Math.round((b - s) / MIN), earlyStart: f.earlyStart, inWocl: f.inWocl });
    }
    const idx = all.indexOf(d);
    const prev = idx > 0 ? all[idx - 1] : undefined;
    if (prev) {
      const rest = Math.round((r - Date.parse(prev.releaseUtc)) / MIN);
      if (rest > 0 && (shortestRestMin === undefined || rest < shortestRestMin)) shortestRestMin = rest;
    }
  }
  let zonesMin = 0;
  for (const m of movesOf(live)) {
    const s = Date.parse(m.startUtc);
    if (s < from || s >= to) continue;
    const a = zoneOffsetMin(opts.timezoneOf(m.dep) ?? home, new Date(s));
    const b = zoneOffsetMin(opts.timezoneOf(m.arr) ?? home, new Date(Date.parse(m.endUtc)));
    zonesMin += Math.abs(wrapDiff(b - a));
  }
  return {
    fromUtc: iso(from),
    toUtc: nowIso,
    earlyStarts,
    woclDuties,
    zonesCrossedH: Math.round(zonesMin / 30) / 2,
    shortestRestMin,
    duties: inWeek.length,
    days: dayList,
  };
}

/** Sleep reminders to schedule for the coming days: bedtime 30 minutes before, nap 15 minutes before. */
export function sleepReminders(plans: LayoverSleepPlan[], nowIso: string, withinH = 72): { kind: "sleep" | "nap"; atUtc: string; plan: LayoverSleepPlan; window: SleepWindow }[] {
  const now = Date.parse(nowIso);
  const out: { kind: "sleep" | "nap"; atUtc: string; plan: LayoverSleepPlan; window: SleepWindow }[] = [];
  for (const p of plans) {
    for (const w of [...p.sleeps, ...(p.nap ? [p.nap] : [])]) {
      const at = Date.parse(w.fromUtc) - (w.kind === "nap" ? 15 : 30) * MIN;
      if (at > now && at < now + withinH * H) out.push({ kind: w.kind, atUtc: iso(at), plan: p, window: w });
    }
  }
  return out.sort((a, b) => a.atUtc.localeCompare(b.atUtc));
}

/** The sleep plan of a layover saved by the pilot: same airport, released within 6 hours of its arrival. */
export function layoverPlanFor(plans: LayoverSleepPlan[], airportIcao: string, arrivalUtc?: string | null): LayoverSleepPlan | undefined {
  const same = plans.filter((p) => p.airportIcao === airportIcao);
  if (!arrivalUtc) return undefined;
  const a = Date.parse(arrivalUtc);
  return same.find((p) => Math.abs(Date.parse(p.releaseUtc) - a) <= 6 * H);
}
