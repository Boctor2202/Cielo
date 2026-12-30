import { isFstdNumber } from "./registration";
import { crewOf, personKey } from "./crewStats";
import type { Flight } from "./types";

/** A flight being imported that is already in the logbook: the same one, or very likely the same one. */
export interface DuplicateMatch {
  kind: "exact" | "probable";
  /** the flight already in the logbook */
  flight: Pick<Flight, "id" | "date" | "depIcao" | "arrIcao" | "outUtc" | "offUtc" | "totalMin">;
}

type F = Pick<Flight, "id" | "date" | "depIcao" | "arrIcao" | "outUtc" | "offUtc" | "totalMin" | "isFstd" | "fstdMin" | "deletedAt"> & { source?: Flight["source"]; registration?: string; flightNumber?: string | null };

/** A flight number without its airline prefix, spaces or leading zeros ("AF 0123", "AFR123" and "123" are one leg). */
const legNumber = (n?: string | null) => {
  const m = n?.toUpperCase().replace(/\s+/g, "").match(/(\d{1,4})([A-Z]?)$/);
  return m ? `${Number(m[1])}${m[2]}` : null;
};

const start = (f: F) => f.outUtc ?? f.offUtc ?? null;
const minutes = (iso: string) => Math.round(Date.parse(iso) / 60_000);

/**
 * Whether a flight is already in the logbook. Exact: same airports and the same off-block to the minute (or, with
 * no times, the same day and total). Probable: same day and airports with an off-block within 10 minutes (a time
 * typed 14:30 and read 14:29), or the same day, airports and total within 5 minutes when one of the two has no
 * times. Simulator sessions: same day and session time.
 */
export function findDuplicate(f: F, logbook: F[]): DuplicateMatch | null {
  let probable: DuplicateMatch | null = null;
  // a flight confirmed from the roster with the same day and flight number and one airport in common: the leg was
  // diverted, or left from another airport than planned (used when nothing closer matches)
  let sameLeg: DuplicateMatch | null = null;
  const num = legNumber(f.flightNumber);
  const s = start(f);
  for (const e of logbook) {
    if (e.deletedAt || e.id === f.id) continue;
    // a simulator session logged as a flight in the file, that the pilot turned into a session here: the same day,
    // device and time
    if (e.isFstd && !f.isFstd) {
      if (e.date === f.date && e.registration && e.registration === f.registration && (e.fstdMin || 0) === (f.totalMin || 0)) return { kind: "exact", flight: e };
      continue;
    }
    // the other way round: a session of the file that an earlier import logged here as a flight
    if (f.isFstd && !e.isFstd && isFstdNumber(f.registration) && e.date === f.date && e.registration === f.registration && (f.fstdMin || 0) === (e.totalMin || 0)) return { kind: "exact", flight: e };
    if (!!e.isFstd !== !!f.isFstd) continue;
    if (f.isFstd) {
      if (e.date === f.date && Math.abs((e.fstdMin || 0) - (f.fstdMin || 0)) <= 5) return { kind: (e.fstdMin || 0) === (f.fstdMin || 0) ? "exact" : "probable", flight: e };
      continue;
    }
    if (e.depIcao !== f.depIcao || e.arrIcao !== f.arrIcao) {
      if (!sameLeg && num && e.source === "roster" && e.date === f.date && (e.depIcao === f.depIcao || e.arrIcao === f.arrIcao) && legNumber(e.flightNumber) === num) sameLeg = { kind: "probable", flight: e };
      continue;
    }
    // a flight confirmed from the roster carries the planned times: the same day and airports is the same leg
    if (e.source === "roster" && e.date === f.date && !probable) probable = { kind: "probable", flight: e };
    const es = start(e);
    if (s && es) {
      const d = Math.abs(minutes(s) - minutes(es));
      if (d === 0) return { kind: "exact", flight: e };
      if (d <= 10 && !probable) probable = { kind: "probable", flight: e };
      continue;
    }
    if (e.date !== f.date) continue;
    const dt = Math.abs((e.totalMin || 0) - (f.totalMin || 0));
    if (!s && !es && dt === 0) return { kind: "exact", flight: e };
    if (dt <= 5 && !probable) probable = { kind: "probable", flight: e };
  }
  return probable ?? sameLeg;
}

/**
 * The flights confirmed from the roster that an airline statement (Air France EP4/EP5) leaves without a match: in
 * the statement's period, matched by none of its rows. Most often a leg that did not fly as planned (cancelled,
 * swapped, diverted with another flight number): the pilot is offered to delete them, else the planned leg stays
 * next to the flown one. Signed or locked flights are left alone, unless the only signature is the pilot's own.
 */
export function rosterLeftovers<T extends Pick<Flight, "id" | "date" | "deletedAt" | "isFstd" | "signatureId" | "locked" | "source">>(statementDates: string[], matchedIds: Iterable<string>, logbook: T[], selfSigned: ReadonlySet<string> = new Set()): T[] {
  if (!statementDates.length) return [];
  const from = statementDates.reduce((a, b) => (b < a ? b : a));
  const to = statementDates.reduce((a, b) => (b > a ? b : a));
  const matched = new Set(matchedIds);
  return logbook
    .filter((e) => e.source === "roster" && !e.deletedAt && !e.isFstd && ((!e.signatureId && !e.locked) || selfSigned.has(e.id)) && e.date >= from && e.date <= to && !matched.has(e.id))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * The rows of an import already in the logbook, matched one to one: a logbook flight stands for one row only, so
 * two circuits sessions the same morning (times often rounded or missing in old logbooks) both stay when the
 * logbook has one of them. The rows of one file are never compared with each other: each row is an entry the
 * pilot logged, even when two look alike.
 */
export function matchImported<T extends F>(rows: T[], logbook: F[]): (DuplicateMatch | null)[] {
  let pool = logbook.filter((e) => !e.deletedAt);
  return rows.map((f) => {
    const m = findDuplicate(f, pool);
    if (m) pool = pool.filter((e) => e.id !== m.flight.id);
    return m;
  });
}

/**
 * A flight already logged, met again in an Air France EP4/EP5 whose SAB code says who took off and landed and
 * with the HUD or not (`fromSab`). The statement is the airline's record: the logged flight takes its takeoffs,
 * landings, pilot flying / monitoring and HUD counts when they differ (a flight confirmed from the roster with
 * one takeoff and one landing as pilot flying, a leg the pilot actually monitored). Without a SAB code, only
 * what the logged flight lacks is filled. A signed or locked flight is left as it is. Null when nothing changes.
 */
export function landingsFill(imported: Flight, logged: Flight, now = new Date().toISOString(), fromSab = false, selfSigned = false, statement = false): Flight | null {
  // a flight confirmed from the roster holds the planned times and no aircraft: the statement's flight replaces it,
  // even signed when the only signature is the pilot's own (automatic signature): it is signed again afterwards,
  // with the flown times. Any airline statement does so; one without takeoffs / landings keeps those logged.
  const replace = (fromSab || statement) && logged.source === "roster";
  if (replace && selfSigned && !logged.deletedAt && !logged.isFstd) logged = { ...logged, signatureId: null, locked: false };
  if (logged.deletedAt || logged.signatureId || logged.locked || logged.isFstd) return null;
  if (replace) {
    const kept = fromSab ? {} : { takeoffsDay: logged.takeoffsDay, takeoffsNight: logged.takeoffsNight, landingsDay: logged.landingsDay, landingsNight: logged.landingsNight, pilotFlying: logged.pilotFlying, hudTakeoffs: logged.hudTakeoffs, hudLandings: logged.hudLandings };
    return { ...imported, ...kept, id: logged.id, createdAt: logged.createdAt, rosterEventId: logged.rosterEventId, source: logged.source, flightNumber: imported.flightNumber ?? logged.flightNumber, operator: imported.operator ?? logged.operator, remarks: logged.remarks ?? imported.remarks, signatureId: null, locked: false, updatedAt: now };
  }
  // the aircraft the logged flight lacks
  const aircraft = !logged.registration && imported.registration ? { registration: imported.registration, aircraftTypeIcao: logged.aircraftTypeIcao ?? imported.aircraftTypeIcao, aircraftId: logged.aircraftId ?? imported.aircraftId } : null;
  const n = (f: Flight) => (f.takeoffsDay ?? 0) + (f.takeoffsNight ?? 0) + (f.landingsDay ?? 0) + (f.landingsNight ?? 0);
  const h = (f: Flight) => (f.hudTakeoffs ?? 0) + (f.hudLandings ?? 0);
  const same = (a: Flight, b: Flight) =>
    a.takeoffsDay === b.takeoffsDay && a.takeoffsNight === b.takeoffsNight && a.landingsDay === b.landingsDay && a.landingsNight === b.landingsNight && !!a.pilotFlying === !!b.pilotFlying;
  const landings = fromSab ? !same(logged, imported) : n(logged) === 0 && n(imported) > 0;
  const hud = fromSab ? (logged.hudTakeoffs ?? 0) !== (imported.hudTakeoffs ?? 0) || (logged.hudLandings ?? 0) !== (imported.hudLandings ?? 0) : h(logged) === 0 && h(imported) > 0;
  const note = h(imported) > 0 && /(^|\s·\s)HUD$/.test(logged.remarks ?? "");
  if (!landings && !hud && !note && !aircraft) return null;
  return {
    ...logged,
    ...(aircraft ?? {}),
    ...(landings
      ? { takeoffsDay: imported.takeoffsDay, takeoffsNight: imported.takeoffsNight, landingsDay: imported.landingsDay, landingsNight: imported.landingsNight, pilotFlying: fromSab ? !!imported.pilotFlying : true }
      : {}),
    ...(hud ? { hudTakeoffs: imported.hudTakeoffs || undefined, hudLandings: imported.hudLandings || undefined } : {}),
    // the "HUD" note an earlier version wrote in the remarks: now a count of its own
    remarks: note ? logged.remarks!.replace(/(^|\s·\s)HUD$/, "").trim() || undefined : logged.remarks,
    updatedAt: now,
  };
}

/**
 * A flight already in the logbook, met again in the file it came from: the single-engine / multi-engine /
 * multi-pilot split the file writes, where an earlier import worked it out from the aircraft type instead. Only when
 * the file has those columns and the flight time is the same; never on a signed or locked flight.
 */
export function operationFill(imported: Flight, logged: Flight, now = new Date().toISOString()): Flight | null {
  if (logged.deletedAt || logged.signatureId || logged.locked || logged.isFstd || imported.isFstd) return null;
  if (logged.totalMin !== imported.totalMin) return null;
  if (logged.multiPilotMin === imported.multiPilotMin && logged.singlePilotSeMin === imported.singlePilotSeMin && logged.singlePilotMeMin === imported.singlePilotMeMin) return null;
  return { ...logged, multiPilotMin: imported.multiPilotMin, singlePilotSeMin: imported.singlePilotSeMin, singlePilotMeMin: imported.singlePilotMeMin, updatedAt: now };
}

/**
 * A flight already in the logbook, met again in a file that names the other pilots: those the logbook lacks are added
 * to its crew. Names already there, and everything else, stay as they are; never on a signed or locked flight.
 */
export function crewFill(imported: Flight, logged: Flight, now = new Date().toISOString()): Flight | null {
  if (logged.deletedAt || logged.signatureId || logged.locked || !imported.crew?.length) return null;
  const known = crewOf(logged);
  const has = new Set([...known.map((p) => p.name), logged.picName ?? ""].map(personKey));
  // another first officer is already named (typed by the pilot, or from the roster): theirs stays
  const sic = known.some((p) => p.seat === "sic");
  const add = imported.crew.filter((m) => !has.has(personKey(m.name)) && !(sic && m.role === "SIC"));
  return add.length ? { ...logged, crew: [...(logged.crew ?? []), ...add], updatedAt: now } : null;
}

const FUNCTION_MIN = ["picMin", "picusMin", "copilotMin", "dualMin", "instructorMin", "examinerMin"] as const;

/**
 * A flight already in the logbook, met again in an imported file: what the logbook lacks is taken from the file (the
 * other pilots, flight number, aircraft, block times, remarks, night, IFR, instrument and cross-country time, the function when the logbook has no
 * function time at all). `file.pilotFlying`: what the file itself says; an imported flight it marks as flown by the pilot
 * is counted so, and one without a landing on either side is counted as pilot monitoring. Whatever
 * the logbook already says stays; never on a signed or locked flight.
 */
export function detailsFill(imported: Flight, logged: Flight, now = new Date().toISOString(), file: { pilotFlying?: boolean } = {}): Flight | null {
  if (logged.deletedAt || logged.signatureId || logged.locked || !!logged.isFstd !== !!imported.isFstd) return null;
  const p: Partial<Flight> = {};
  if (!logged.flightNumber && imported.flightNumber) p.flightNumber = imported.flightNumber;
  if (!logged.registration && imported.registration) p.registration = imported.registration;
  if (!logged.aircraftTypeIcao && imported.aircraftTypeIcao) Object.assign(p, { aircraftTypeIcao: imported.aircraftTypeIcao, aircraftModel: logged.aircraftModel ?? imported.aircraftModel });
  if (!logged.remarks && imported.remarks) p.remarks = imported.remarks;
  if (!logged.picName && imported.picName && logged.function !== "PIC" && imported.function === logged.function) p.picName = imported.picName;
  if (logged.isFstd && !logged.fstdType && imported.fstdType) p.fstdType = imported.fstdType;
  if (logged.source === "import" && !logged.isFstd && file.pilotFlying !== undefined && file.pilotFlying !== !!logged.pilotFlying) {
    // never against the landings already logged
    const landed = (logged.landingsDay ?? 0) + (logged.landingsNight ?? 0) > 0;
    if (file.pilotFlying || !landed) p.pilotFlying = file.pilotFlying;
  }
  // times and durations: only of the very same flight time
  if (!logged.isFstd && logged.totalMin > 0 && logged.totalMin === imported.totalMin) {
    if (!logged.outUtc && !logged.inUtc && logged.date === imported.date && imported.outUtc && imported.inUtc) Object.assign(p, { outUtc: imported.outUtc, inUtc: imported.inUtc });
    const fn = (f: Flight) => FUNCTION_MIN.reduce((t, k) => t + (f[k] || 0), 0);
    if (!fn(logged) && fn(imported)) {
      Object.assign(p, { function: imported.function, ...(imported.picName && !logged.picName ? { picName: imported.picName } : {}) });
      for (const k of FUNCTION_MIN) p[k] = imported[k];
    }
    // a night time worked out by Geardown is not something the file says
    if (!logged.nightMin && imported.nightMin && imported.nightCalc === "manual") Object.assign(p, { nightMin: imported.nightMin, nightCalc: "manual" });
    for (const k of ["ifrMin", "actualImcMin", "xcMin", "lifusMin"] as const) if (!logged[k] && imported[k]) p[k] = imported[k];
  }
  const crew = crewFill(imported, p.function ? { ...logged, function: p.function, picName: p.picName ?? logged.picName } : logged, now);
  if (!crew && !Object.keys(p).length) return null;
  return { ...(crew ?? logged), ...p, updatedAt: now };
}

/**
 * What makes two logbook entries the same entry: every field the pilot logged (ids, timestamps and the source
 * left out). Two circuits sessions the same morning with no times but different totals, landings or remarks are
 * two entries; two rows equal in all of these are one entry written twice (an import run twice, two devices).
 */
const SAME_FIELDS = [
  "date", "depIcao", "arrIcao", "via", "outUtc", "offUtc", "onUtc", "inUtc", "registration", "aircraftTypeIcao", "flightNumber",
  "function", "picName", "totalMin", "airMin", "singlePilotSeMin", "singlePilotMeMin", "multiPilotMin", "picMin", "picusMin",
  "copilotMin", "dualMin", "instructorMin", "examinerMin", "nightMin", "ifrMin", "actualImcMin", "xcMin", "takeoffsDay",
  "takeoffsNight", "landingsDay", "landingsNight", "pilotFlying", "isFstd", "fstdType", "fstdMin", "remarks", "loggedShare",
] as const;

export function sameEntryKey(f: Flight): string {
  const r = f as unknown as Record<string, unknown>;
  return JSON.stringify(SAME_FIELDS.map((k) => {
    const v = r[k];
    if (v === undefined || v === null || v === "") return null;
    if (typeof v === "string" && (k.endsWith("Utc"))) return Math.round(Date.parse(v) / 60_000);
    if (typeof v === "string") return v.trim().toUpperCase();
    return v === false || v === 0 ? null : v;
  }));
}

export interface DuplicateGroup {
  /** the entry kept: signed or locked first, then the most filled in, then the oldest */
  keep: Flight;
  /** the copies that can go */
  extra: Flight[];
}

const filled = (f: Flight) => Object.values(f as unknown as Record<string, unknown>).filter((v) => v !== null && v !== undefined && v !== "" && v !== 0 && v !== false).length;

/**
 * Entries of the logbook written more than once, identical in every logged field. A signed or locked copy is
 * never offered for removal: when a group holds several of them they all stay.
 */
export function findDuplicateGroups(flights: Flight[]): DuplicateGroup[] {
  const by = new Map<string, Flight[]>();
  for (const f of flights) {
    if (f.deletedAt) continue;
    const k = sameEntryKey(f);
    const g = by.get(k);
    if (g) g.push(f);
    else by.set(k, [f]);
  }
  const out: DuplicateGroup[] = [];
  for (const g of by.values()) {
    if (g.length < 2) continue;
    const protectedOf = (f: Flight) => !!f.signatureId || !!f.locked;
    const sorted = [...g].sort((a, b) =>
      Number(protectedOf(b)) - Number(protectedOf(a)) || filled(b) - filled(a) || String(a.createdAt).localeCompare(String(b.createdAt)) || a.id.localeCompare(b.id));
    const [keep, ...rest] = sorted;
    const extra = rest.filter((f) => !protectedOf(f));
    if (extra.length) out.push({ keep: keep!, extra });
  }
  return out.sort((a, b) => a.keep.date.localeCompare(b.keep.date));
}
