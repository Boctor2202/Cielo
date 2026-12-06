// The Prébriefing: the next rotation from the roster, with what a crew checks
// before reporting (duty limits, weather, alternates, NOTAMs).
//
// The roster only gives departure and arrival: the planned alternate is not
// known, so alternates here are suggestions the pilot confirms or replaces.

import { analyseFtl, DEFAULT_FTL_SETTINGS, dutyPeriodsFromRoster, type DutyAnalysis, type FtlSettings } from "./ftl";
import { distanceNm, type LatLon } from "./geo";
import { notamOverlaps, sortNotams, type Notam, type NotamRole } from "./notam";
import { isNight } from "./solar";
import type { RosterEvent } from "./types";

export interface PrebriefLeg {
  id: string;
  flightNumber?: string;
  dep: string;
  arr: string;
  /** off-block and on-block, ISO UTC */
  stdUtc: string;
  staUtc: string;
  aircraftReg?: string;
  aircraftTypeIcao?: string;
  /** positioning as a passenger */
  deadhead: boolean;
}

export interface PrebriefRotation {
  id: string;
  reportUtc: string;
  releaseUtc: string;
  /** report and release come from the roster (otherwise worked out from the FTL settings) */
  reportKnown: boolean;
  releaseKnown: boolean;
  legs: PrebriefLeg[];
  /** FDP, max FDP and rest before, from the FTL analysis */
  analysis?: DutyAnalysis;
}

/**
 * The rotations (flight duty periods) still to come or under way, soonest
 * first, from the roster. Options (tentative) and cancelled duties are left out.
 */
export function upcomingRotations(
  events: RosterEvent[],
  nowIso: string,
  settings: FtlSettings = DEFAULT_FTL_SETTINGS,
  limit = 10,
): PrebriefRotation[] {
  const live = events.filter((e) => !e.deletedAt && !e.tentative);
  const duties = dutyPeriodsFromRoster(live, settings);
  const report = analyseFtl(duties, nowIso, settings);
  const byId = new Map(report.duties.map((a) => [a.duty.id, a]));
  const legsAll = live
    .filter((e) => (e.kind === "FLIGHT" || e.kind === "DEADHEAD") && e.depIcao && e.arrIcao)
    .sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  const out: PrebriefRotation[] = [];
  for (const d of duties) {
    if (d.kind !== "FDP" || d.releaseUtc <= nowIso) continue;
    const legs = legsAll
      .filter((e) => e.startUtc >= d.reportUtc && e.startUtc < d.releaseUtc)
      .map<PrebriefLeg>((e) => ({
        id: e.id,
        flightNumber: e.flightNumber || undefined,
        dep: e.depIcao!.toUpperCase(),
        arr: e.arrIcao!.toUpperCase(),
        stdUtc: e.startUtc,
        staUtc: e.endUtc,
        aircraftReg: e.aircraftReg || undefined,
        aircraftTypeIcao: e.aircraftTypeIcao || undefined,
        deadhead: e.kind === "DEADHEAD",
      }));
    if (!legs.length) continue;
    out.push({
      id: d.id,
      reportUtc: d.reportUtc,
      releaseUtc: d.releaseUtc,
      reportKnown: !!d.reportKnown,
      releaseKnown: !!d.releaseKnown,
      legs,
      analysis: byId.get(d.id),
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Take-off or landing in the dark (sun more than 6° below the horizon). */
export function legNight(leg: PrebriefLeg, at: (icao: string) => LatLon | undefined): { takeoff: boolean; landing: boolean } {
  const d = at(leg.dep);
  const a = at(leg.arr);
  return {
    takeoff: d ? isNight(d.lat, d.lon, Date.parse(leg.stdUtc)) : false,
    landing: a ? isNight(a.lat, a.lon, Date.parse(leg.staUtc)) : false,
  };
}

// ----------------------------------------------------------------- alternates

export interface AlternateSite extends LatLon {
  icao: string;
  name: string;
  /** 3 large airport, 2 medium, 1 small */
  size?: number;
  /** longest runway, feet */
  runwayFt?: number;
}

export interface AlternateSuggestion {
  icao: string;
  name: string;
  distanceNm: number;
  runwayFt?: number;
}

/** A military field, by its name ("Pratica di Mare Air Base", "RAF Brize Norton"); joint-use airports stay in. */
export function isMilitaryField(name: string): boolean {
  return /\b(air ?base|base a[ée]rienne|raf|naval air station|fliegerhorst|air force|aeroporto militare|base a[ée]rea)\b/i.test(name) && !/\b(airport|international|a[ée]roport|aeropuerto|aeroporto|flughafen)\b/i.test(name);
}

/**
 * Airports near the destination that could serve as alternates: a runway at
 * least as long as asked (by default 90 % of the destination's longest, capped
 * at 7,000 ft), civil fields only, nearest first. Only a suggestion: the operator's flight plan
 * decides.
 */
export function suggestAlternates(
  dest: AlternateSite,
  sites: AlternateSite[],
  opts: { minRunwayFt?: number; maxNm?: number; count?: number; exclude?: string[] } = {},
): AlternateSuggestion[] {
  const maxNm = opts.maxNm ?? 200;
  const minRunwayFt = opts.minRunwayFt ?? Math.min(7000, Math.round((dest.runwayFt ?? 5000) * 0.9));
  const exclude = new Set([dest.icao, ...(opts.exclude ?? [])].map((s) => s.toUpperCase()));
  const minSize = (dest.size ?? 2) >= 2 ? 2 : 1;
  return sites
    .filter((s) => !exclude.has(s.icao) && /^[A-Z]{4}$/.test(s.icao) && (s.size ?? 1) >= minSize && (s.runwayFt ?? 0) >= minRunwayFt && !isMilitaryField(s.name))
    .map((s) => ({ icao: s.icao, name: s.name, distanceNm: Math.round(distanceNm(dest, s)), runwayFt: s.runwayFt }))
    .filter((s) => s.distanceNm > 5 && s.distanceNm <= maxNm)
    .sort((a, b) => a.distanceNm - b.distanceNm)
    .slice(0, opts.count ?? 4);
}

// --------------------------------------------------------------------- NOTAMs

/** The time a NOTAM must overlap to matter for this leg, by where it applies. */
export function notamWindow(role: NotamRole, leg: Pick<PrebriefLeg, "stdUtc" | "staUtc">): [string, string] {
  const at = (iso: string, min: number) => new Date(Date.parse(iso) + min * 60_000).toISOString();
  switch (role) {
    case "dep":
      return [at(leg.stdUtc, -60), at(leg.stdUtc, 60)];
    case "dest":
      return [at(leg.staUtc, -60), at(leg.staUtc, 60)];
    case "alt":
      return [leg.staUtc, at(leg.staUtc, 180)];
    default:
      return [leg.stdUtc, leg.staUtc];
  }
}

export interface LegNotams {
  /** in force at the time of the leg, most important first */
  relevant: Notam[];
  /** the rest of the bulletin for that place (outside the leg's time) */
  other: Notam[];
}

/**
 * NOTAMs of a bulletin split by role (dep, dest, alt, en route), keeping those
 * in force when the leg uses that place. A NOTAM listed for an aerodrome that
 * is both departure and destination of the rotation stays with its role.
 */
export function legNotams(notams: Notam[], leg: Pick<PrebriefLeg, "stdUtc" | "staUtc">): Record<NotamRole, LegNotams> {
  const roles: NotamRole[] = ["dep", "dest", "alt", "enroute", "other"];
  const out = Object.fromEntries(roles.map((r) => [r, { relevant: [] as Notam[], other: [] as Notam[] }])) as Record<NotamRole, LegNotams>;
  for (const n of notams) {
    const [from, to] = notamWindow(n.role, leg);
    (notamOverlaps(n, from, to) ? out[n.role].relevant : out[n.role].other).push(n);
  }
  for (const r of roles) {
    out[r].relevant = sortNotams(out[r].relevant);
    out[r].other = sortNotams(out[r].other);
  }
  return out;
}
