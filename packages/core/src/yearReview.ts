import type { Flight } from "./types";

/**
 * « Rétrospective »: one pilot's year in numbers, in the shape the year-in-review reel reads
 * (marketing/viral/year-2026.html, also served at geardown.app/retro/). Worked out from the logbook on the device,
 * so every pilot with flights in the year gets one, without anything rendered or stored by us.
 */
export interface YearReview {
  lang: "fr" | "en" | "es";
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
}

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
  opts: { locale?: string; name?: string | null; asOf?: Date } = {},
): YearReview | null {
  const fs = flights.filter((f) => !f.deletedAt && f.date?.startsWith(`${year}-`) && (f.totalMin ?? 0) > 0);
  if (!fs.length) return null;
  const loc = (opts.locale ?? "en").slice(0, 2);
  const lang: YearReview["lang"] = loc === "fr" || loc === "es" ? loc : "en";
  const asOf = opts.asOf ?? new Date();
  const code = (c?: string | null) => (c ?? "").trim().toUpperCase();

  let nm = 0;
  const seen = new Set<string>();
  const count = new Map<string, number>();
  const types = new Map<string, number>();
  const months = Array<number>(12).fill(0);
  let longest: Flight | null = null;
  let first = fs[0]!.date;
  for (const f of fs) {
    const a = code(f.depIcao), b = code(f.arrIcao);
    for (const x of [a, b]) if (x) (seen.add(x), count.set(x, (count.get(x) ?? 0) + 1));
    const pa = a ? coords(a) : undefined, pb = b ? coords(b) : undefined;
    if (pa && pb) nm += nmBetween(pa, pb);
    const t = code(f.aircraftTypeIcao);
    if (t) types.set(t, (types.get(t) ?? 0) + 1);
    months[Number(f.date.slice(5, 7)) - 1]! += 1;
    if (a && b && a !== b && (!longest || f.totalMin > longest.totalMin)) longest = f;
    if (f.date < first) first = f.date;
  }
  const top = (m: Map<string, number>) => [...m].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
  const fav = top(count);
  const firstDay = Date.UTC(+first.slice(0, 4), +first.slice(5, 7) - 1, +first.slice(8, 10));
  const weeks = Math.max(1, Math.round(((asOf.getTime() - firstDay) / 86_400_000 / 7) * 10) / 10);
  const L = longest as Flight | null;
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
    asOf: new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" }).format(asOf),
    weeks,
    nm: Math.round(nm),
    lon0: (fav ? coords(fav)?.[1] : undefined) ?? 5,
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
