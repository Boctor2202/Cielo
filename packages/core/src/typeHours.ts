import type { Flight, OpeningBalance } from "./types";

/**
 * Hours on each aircraft type, by function and condition: what an application form, an insurer or an authority asks
 * for ("PIC on type", "dual", "cross-country"...). One line per type, the most flown first.
 *
 *  - Block time of real flights; simulator sessions stand apart (`simMin`) and never add to the total.
 *  - PICUS is shown apart, never inside PIC (same rule as `experience`).
 *  - Cross-country is only what the flights hold as such (`xcMin`): it is never deduced from the route.
 *  - Totals carried forward from paper count on their type when they name one. They keep no PICUS, cross-country nor LIFUS.
 *    Those without a type are on the line whose `type` is "" (last), as are flights entered without a type.
 */
export interface TypeHours {
  type: string;
  flights: number;
  totalMin: number;
  picMin: number;
  picusMin: number;
  sicMin: number;
  dualMin: number;
  instructorMin: number;
  xcMin: number;
  lifusMin: number;
  nightMin: number;
  ifrMin: number;
  landings: number;
  simMin: number;
  /** the part of the total that comes from paper totals carried forward */
  carriedMin: number;
}

const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const zero = (type: string): TypeHours => ({ type, flights: 0, totalMin: 0, picMin: 0, picusMin: 0, sicMin: 0, dualMin: 0, instructorMin: 0, xcMin: 0, lifusMin: 0, nightMin: 0, ifrMin: 0, landings: 0, simMin: 0, carriedMin: 0 });

export function typeHours(flights: readonly Flight[], opening: readonly OpeningBalance[] = []): TypeHours[] {
  const rows = new Map<string, TypeHours>();
  const row = (type: string | null | undefined) => {
    const k = (type ?? "").trim().toUpperCase();
    let r = rows.get(k);
    if (!r) rows.set(k, (r = zero(k)));
    return r;
  };
  for (const f of flights) {
    if (f.deletedAt) continue;
    const r = row(f.aircraftTypeIcao);
    if (f.isFstd) {
      r.simMin += n(f.fstdMin) || n(f.totalMin);
      continue;
    }
    r.flights++;
    r.totalMin += n(f.totalMin);
    r.picMin += n(f.picMin);
    r.picusMin += n(f.picusMin);
    r.sicMin += n(f.copilotMin);
    r.dualMin += n(f.dualMin);
    r.instructorMin += n(f.instructorMin);
    r.xcMin += n(f.xcMin);
    r.lifusMin += n(f.lifusMin);
    r.nightMin += n(f.nightMin);
    r.ifrMin += n(f.ifrMin);
    r.landings += n(f.landingsDay) + n(f.landingsNight);
  }
  for (const b of opening) {
    if (b.deletedAt) continue;
    const r = row(b.aircraftTypeIcao);
    r.totalMin += n(b.totalMin);
    r.carriedMin += n(b.totalMin);
    r.picMin += n(b.picMin);
    r.sicMin += n(b.copilotMin);
    r.dualMin += n(b.dualMin);
    r.instructorMin += n(b.instructorMin);
    r.nightMin += n(b.nightMin);
    r.ifrMin += n(b.ifrMin);
    r.landings += n(b.landingsDay) + n(b.landingsNight);
    r.simMin += n(b.fstdMin);
  }
  return [...rows.values()]
    .filter((r) => r.totalMin || r.simMin || r.flights)
    .sort((a, b) => Number(!a.type) - Number(!b.type) || b.totalMin - a.totalMin || b.simMin - a.simMin || a.type.localeCompare(b.type));
}

/** All the types together: the last line of the table. */
export function sumTypeHours(rows: readonly TypeHours[]): TypeHours {
  const t = zero("");
  for (const r of rows) for (const k of Object.keys(t) as (keyof TypeHours)[]) if (k !== "type") t[k] += r[k];
  return t;
}
