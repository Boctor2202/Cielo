import { crewStats } from "./crewStats";
import type { Flight } from "./types";

/**
 * « Rétrospective »: one pilot's year in numbers, in the shape the year-in-review reel reads
 * (apps/web/public/retro/2026.html, geardown.app/retro/). Worked out from the logbook on the device,
 * so every pilot with flights in the year gets one, without anything rendered or stored by us.
 */
export interface YearReview {
  lang: "fr" | "en" | "es" | "de";
  name: string;
  flights: number;
  hours: number;
  night: number;
  landings: number;
  airports: number;
  type: string | null;
  fav: string | null;
  /** [from, to, block minutes, [lat, lon] of from, [lat, lon] of to] */
  longest: [string, string, number, [number, number] | null, [number, number] | null] | null;
  months: number[];
  asOf: string;
  weeks: number;
  nm: number;
  lon0: number;
  /** ISO codes of the countries, in the order they were first visited */
  countries: string[];
  /** the pair flown most, both ways together: [one end, the other, legs] */
  route: [string, string, number] | null;
  /** the day with the most flights: [date, flights, block minutes] */
  busiest: [string, number, number] | null;
  /** different aircraft (registrations) */
  tails: number;
  /** different people on board, a number only: no name leaves the logbook */
  crew: number;
  /** the network the reel draws: the airports of `legs`, [lat, lon] rounded to 0.01° */
  pts: Record<string, [number, number]>;
  /**
   * each route the first time it was flown, in order: [from, to, month 0–11]; both ways count as one.
   * A route far from home comes back in every month it was flown.
   */
  legs: [string, string, number][];
  /** per month: nautical miles and hours flown (not cumulated) */
  nmBy: number[];
  hoursBy: number[];
  /** the month (0–11) of the first visit, same order as `countries` */
  countriesIn: number[];
  /** the legs of the busiest day, in order */
  busiestLegs: [string, string][];
}

/** Routes kept for the reel: beyond that the map is a tangle and the link too long. */
const MAX_LEGS = 70;
/** Repeats of far routes, month after month. */
const MAX_REPEATS = 24;
/** A route is far when one end is more than this from the pilot's usual airport (nautical miles), or on another continent. */
const FAR_NM = 1300;

type Coords = (icao: string) => [number, number] | undefined;

const nmBetween = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180;
  const [p1, l1, p2, l2] = [a[0] * r, a[1] * r, b[0] * r, b[1] * r];
  return 3440.065 * 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
};

/** The year's flights (not deleted, actually flown: a simulator session has no block time), or null when there is none. */
export function yearReview(
  flights: Flight[],
  year: number,
  coords: Coords,
  opts: { locale?: string; name?: string | null; asOf?: Date; country?: (icao: string) => string | undefined; timezone?: (icao: string) => string | undefined } = {},
): YearReview | null {
  const fs = flights.filter((f) => !f.deletedAt && f.date?.startsWith(`${year}-`) && (f.totalMin ?? 0) > 0);
  if (!fs.length) return null;
  const loc = (opts.locale ?? "en").slice(0, 2);
  const lang: YearReview["lang"] = loc === "fr" || loc === "es" || loc === "de" ? loc : "en";
  const asOf = opts.asOf ?? new Date();
  const code = (c?: string | null) => (c ?? "").trim().toUpperCase();

  let nm = 0;
  const seen = new Set<string>();
  const count = new Map<string, number>();
  const types = new Map<string, number>();
  const months = Array<number>(12).fill(0);
  const countries = new Map<string, number>();
  const nmBy = Array<number>(12).fill(0);
  const minBy = Array<number>(12).fill(0);
  const legs = new Map<string, [string, string, number]>();
  /** every route once per month, in the order flown */
  const monthly = new Map<string, { pair: string; leg: [string, string, number] }>();
  const legsOf = new Map<string, [string, string][]>();
  const routes = new Map<string, number>();
  const tails = new Set<string>();
  const days = new Map<string, [number, number]>();
  let longest: Flight | null = null;
  let first = fs[0]!.date;
  for (const f of [...fs].sort((x, y) => (x.outUtc ?? x.date).localeCompare(y.outUtc ?? y.date))) {
    const a = code(f.depIcao), b = code(f.arrIcao);
    const month = Number(f.date.slice(5, 7)) - 1;
    minBy[month]! += f.totalMin;
    for (const x of [a, b]) if (x) (seen.add(x), count.set(x, (count.get(x) ?? 0) + 1));
    for (const x of [a, b]) {
      const c = x ? opts.country?.(x) : undefined;
      if (c && !countries.has(c)) countries.set(c, month);
    }
    if (a && b && a !== b) {
      const pair = [a, b].sort().join(" ");
      routes.set(pair, (routes.get(pair) ?? 0) + 1);
    }
    if (f.registration) tails.add(code(f.registration).replace(/-/g, ""));
    const day = days.get(f.date) ?? [0, 0];
    days.set(f.date, [day[0] + 1, day[1] + f.totalMin]);
    const pa = a ? coords(a) : undefined, pb = b ? coords(b) : undefined;
    if (pa && pb) {
      const d = nmBetween(pa, pb);
      nm += d;
      nmBy[month]! += d;
      if (a !== b) {
        const pair = [a, b].sort().join(" ");
        if (!legs.has(pair)) legs.set(pair, [a, b, month]);
        if (!monthly.has(`${month} ${pair}`)) monthly.set(`${month} ${pair}`, { pair, leg: [a, b, month] });
        legsOf.set(f.date, [...(legsOf.get(f.date) ?? []), [a, b]]);
      }
    }
    const t = code(f.aircraftTypeIcao);
    if (t) types.set(t, (types.get(t) ?? 0) + 1);
    months[month]! += 1;
    if (a && b && a !== b && (!longest || f.totalMin > longest.totalMin)) longest = f;
    if (f.date < first) first = f.date;
  }
  const top = (m: Map<string, number>) => [...m].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
  const fav = top(count);
  const firstDay = Date.UTC(+first.slice(0, 4), +first.slice(5, 7) - 1, +first.slice(8, 10));
  const weeks = Math.max(1, Math.round(((asOf.getTime() - firstDay) / 86_400_000 / 7) * 10) / 10);
  const L = longest as Flight | null;
  const dayName = (d: Date) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" }).format(d);
  const route = [...routes].sort((x, y) => y[1] - x[1])[0];
  const busy = [...days].sort((x, y) => y[1][0] - x[1][0] || y[1][1] - x[1][1])[0];
  // when there are too many routes: the far ones first, then one to each country, then the most flown.
  // Sorting on use alone dropped the long trips flown once, the ones a pilot looks for.
  const home = fav ? coords(fav) : undefined;
  const away = (c: string) => (home ? nmBetween(home, coords(c)!) : 0);
  const reach = (l: [string, string, number]) => Math.max(away(l[0]), away(l[1]));
  // "Africa/Casablanca" → "Africa"
  const area = (c: string) => opts.timezone?.(c)?.split("/")[0];
  const homeArea = fav ? area(fav) : undefined;
  const overseas = (l: [string, string, number]) => !!homeArea && [l[0], l[1]].some((c) => (area(c) ?? homeArea) !== homeArea);
  const byUse = [...legs].sort((x, y) => (routes.get(y[0]) ?? 0) - (routes.get(x[0]) ?? 0));
  const far = byUse.filter(([, l]) => reach(l) > FAR_NM || overseas(l)).sort((x, y) => reach(y[1]) - reach(x[1]));
  const abroad: typeof byUse = [];
  const covered = new Set<string>();
  for (const e of byUse) {
    const fresh = [e[1][0], e[1][1]].map((c) => opts.country?.(c)).filter((c): c is string => !!c && !covered.has(c));
    if (fresh.length) abroad.push(e);
    for (const c of fresh) covered.add(c);
  }
  const keep = new Set([...far, ...abroad, ...byUse].map(([k]) => k).filter((k, n, all) => all.indexOf(k) === n).slice(0, MAX_LEGS));
  const farPairs = new Set(far.map(([k]) => k));
  let repeats = 0;
  const drawn = [...monthly.values()]
    .filter(({ pair, leg }) => keep.has(pair) && (legs.get(pair)![2] === leg[2] || (farPairs.has(pair) && ++repeats <= MAX_REPEATS)))
    .map(({ leg }) => leg);
  const busiestLegs = (busy && legsOf.get(busy[0])?.slice(0, 8)) || [];
  const pts: Record<string, [number, number]> = {};
  for (const c of [...(fav ? [fav] : []), ...drawn.flatMap(([a, b]) => [a, b]), ...busiestLegs.flat(), ...(route?.[0].split(" ") ?? []), ...(L ? [code(L.depIcao), code(L.arrIcao)] : [])]) {
    const p = coords(c);
    if (p) pts[c] = [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
  }
  return {
    lang,
    name: (opts.name ?? "").trim().split(/\s+/)[0]?.replace(/^./, (c) => c.toUpperCase()) ?? "",
    flights: fs.length,
    hours: Math.round(fs.reduce((s, f) => s + (f.totalMin ?? 0), 0) / 60),
    night: Math.round(fs.reduce((s, f) => s + (f.nightMin ?? 0), 0) / 60),
    landings: fs.reduce((s, f) => s + (f.landingsDay ?? 0) + (f.landingsNight ?? 0), 0),
    airports: seen.size,
    type: top(types),
    fav,
    longest: L ? [code(L.depIcao), code(L.arrIcao), L.totalMin, coords(code(L.depIcao)) ?? null, coords(code(L.arrIcao)) ?? null] : null,
    months,
    asOf: dayName(asOf),
    weeks,
    nm: Math.round(nm),
    lon0: (fav ? coords(fav)?.[1] : undefined) ?? 5,
    countries: [...countries.keys()],
    route: route ? [...(route[0].split(" ") as [string, string]), route[1]] : null,
    busiest: busy ? [dayName(new Date(`${busy[0]}T12:00:00Z`)), busy[1][0], busy[1][1]] : null,
    tails: tails.size,
    crew: crewStats(fs, opts.name ?? undefined).length,
    pts,
    legs: drawn,
    nmBy: nmBy.map(Math.round),
    hoursBy: minBy.map((m) => Math.round(m / 6) / 10),
    countriesIn: [...countries.values()],
    busiestLegs,
  };
}

/** UTF-8 JSON → base64, for the reel's URL fragment (the fragment never leaves the device: no server sees the numbers). */
export function yearReviewFragment(r: YearReview): string {
  const bytes: number[] = [];
  for (const ch of JSON.stringify(r)) {
    let c = ch.codePointAt(0)!;
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const [x, y, z] = [bytes[i]!, bytes[i + 1], bytes[i + 2]];
    const n = (x << 16) | ((y ?? 0) << 8) | (z ?? 0);
    out += A[(n >> 18) & 63]! + A[(n >> 12) & 63]! + (y === undefined ? "=" : A[(n >> 6) & 63]!) + (z === undefined ? "=" : A[n & 63]!);
  }
  return out;
}
