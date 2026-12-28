import Storage from "expo-sqlite/kv-store";
import {
  crewOf,
  defaultIfrFor,
  deriveFlightTimes,
  formatClock,
  usualFunction,
  type Aircraft,
  type AircraftType,
  type Flight,
  type FlightFormInput,
  type Pilot,
  type RosterEvent,
} from "@cielo/core";
import { lookupAirport } from "./airports";
import { feedReadAt } from "./calendarFeeds";

/**
 * Flights to confirm: every FLIGHT duty of the roster that has ended and is not in the logbook yet becomes a
 * draft, already filled from the roster (date, route, scheduled block times, flight number, aircraft) and the
 * pilot's defaults. The pilot confirms it in one tap, or opens it to adjust the times first.
 */

/** How far back drafts are offered. */
const WINDOW_DAYS = 45;
const DISMISSED_KEY = "drafts.dismissed";

export function loadDismissed(): Set<string> {
  try {
    const raw = Storage.getItemSync(DISMISSED_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

/** Hides a draft on this phone (the roster event itself is left untouched). */
export function dismissDraft(id: string): void {
  const s = loadDismissed();
  s.add(id);
  // keep the list short: ids older than the window no longer matter
  try {
    Storage.setItemSync(DISMISSED_KEY, JSON.stringify([...s].slice(-500)));
  } catch {
    // not persisted: the draft comes back next launch
  }
}

const routeKey = (date: string, dep?: string, arr?: string) => `${date}|${(dep ?? "").toUpperCase()}|${(arr ?? "").toUpperCase()}`;

/** after a flight ends, the time a crew portal is given to hold its actual times before the calendar is read again */
const SETTLE_MS = 60 * 60_000;

/**
 * Roster flights that ended, are not logged (linked or same date and route) and were not dismissed. An option
 * (not confirmed) is never one. A flight from a subscribed calendar (Leon, a crew portal) waits until the calendar
 * was read at least an hour after the flight ended: the draft then carries the times the portal holds once flown.
 */
export function pendingDrafts(events: RosterEvent[], flights: Flight[], dismissed: Set<string>, now = new Date()): RosterEvent[] {
  const nowIso = now.toISOString();
  const from = new Date(now.getTime() - WINDOW_DAYS * 86_400_000).toISOString();
  const logged = new Set(flights.filter((f) => !f.deletedAt && !f.isFstd).map((f) => routeKey(f.date, f.depIcao, f.arrIcao)));
  const linked = new Set(flights.filter((f) => !f.deletedAt && f.rosterEventId).map((f) => f.rosterEventId!));
  // a duty linked to a flight since deleted is a flight to log again
  const live = new Set(flights.filter((f) => !f.deletedAt).map((f) => f.id));
  const settled = (e: RosterEvent) => {
    const read = feedReadAt(e.rosterId);
    return !read || Date.parse(read) >= Date.parse(e.endUtc) + SETTLE_MS;
  };
  return events
    .filter(
      (e) =>
        !e.deletedAt &&
        e.kind === "FLIGHT" &&
        !e.tentative &&
        settled(e) &&
        !(e.flightId && live.has(e.flightId)) &&
        !linked.has(e.id) &&
        !dismissed.has(e.id) &&
        !!e.depIcao &&
        !!e.arrIcao &&
        e.depIcao !== e.arrIcao &&
        // a duty of 20 hours or more is a rotation or a day in the calendar, never one flight
        Date.parse(e.endUtc) - Date.parse(e.startUtc) < 20 * 3600_000 &&
        e.endUtc <= nowIso &&
        e.startUtc >= from &&
        !logged.has(routeKey(e.startUtc.slice(0, 10), e.depIcao, e.arrIcao)),
    )
    .sort((a, b) => a.startUtc.localeCompare(b.startUtc));
}

export interface DraftContext {
  pilot: Pilot;
  aircraft: Aircraft[];
  aircraftTypes: AircraftType[];
  /** the last flight logged (or confirmed just before): its pilot flying, for the "alternate" rule, and its crew */
  previous?: Flight;
  /** names the pilot gave to crew codes of a roster (Leon "CWE01" → "Warnke"), learnt from flights already logged */
  crewNames?: Map<string, string>;
}

/** Crew code → the name the pilot wrote for that captain or first officer on a flight confirmed from the roster. */
export function learnCrewNames(events: RosterEvent[], flights: Flight[]): Map<string, string> {
  const byId = new Map(events.map((e) => [e.id, e]));
  const names = new Map<string, string>();
  for (const f of [...flights].reverse()) {
    const roster = f.rosterEventId && !f.deletedAt ? byId.get(f.rosterEventId)?.crew : undefined;
    if (!roster?.length) continue;
    const crew = crewOf(f);
    for (const [role, seat] of [["CPT", "pic"], ["FO", "sic"]] as const) {
      const code = roster.find((c) => c.role === role)?.name;
      const name = crew.find((p) => p.seat === seat)?.name;
      if (code && name && name !== code) names.set(code, name);
    }
  }
  return names;
}

/** The aircraft and type a roster event points to (registration first, then the type code). */
export function draftAircraft(e: RosterEvent, ctx: Pick<DraftContext, "aircraft" | "aircraftTypes">) {
  const reg = e.aircraftReg?.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const ac = reg ? ctx.aircraft.find((a) => !a.deletedAt && a.registration.toUpperCase().replace(/[^A-Z0-9]/g, "") === reg) : undefined;
  const type = ac
    ? ctx.aircraftTypes.find((x) => x.id === ac.aircraftTypeId)
    : e.aircraftTypeIcao
      ? ctx.aircraftTypes.find((x) => x.icao.toUpperCase() === e.aircraftTypeIcao!.toUpperCase())
      : undefined;
  return { ac, type };
}

/** The logbook entry a draft becomes when confirmed as is: scheduled block times, pilot's defaults. */
export function draftToFlight(e: RosterEvent, ctx: DraftContext): Partial<Flight> {
  const { pilot } = ctx;
  const { ac, type } = draftAircraft(e, ctx);
  const pilotFlying =
    pilot.defaultPilotFlying === "always" ? true : pilot.defaultPilotFlying === "never" ? false : !(ctx.previous?.pilotFlying ?? false);
  // a printed roster (Leon) names the captain and the crew by code: the pilot's function follows
  const rosterCrew = e.crew ?? [];
  const captain = rosterCrew.find((c) => c.role === "CPT");
  // else the function of the flight before this one
  const usual = usualFunction(ctx.previous ? [ctx.previous] : [], pilot.defaultFunction);
  const fn = captain ? (usual === "PIC" ? "SIC" : usual) : rosterCrew.some((c) => c.role === "FO") ? "PIC" : usual;
  const nameOf = (code: string) => ctx.crewNames?.get(code) ?? code;
  const input: FlightFormInput = {
    date: e.startUtc.slice(0, 10),
    flightNumber: e.flightNumber || undefined,
    depIcao: e.depIcao!.toUpperCase(),
    arrIcao: e.arrIcao!.toUpperCase(),
    out: formatClock(e.startUtc),
    in: formatClock(e.endUtc),
    aircraftId: ac?.id ?? null,
    registration: ac?.registration ?? e.aircraftReg ?? undefined,
    aircraftTypeIcao: type?.icao ?? e.aircraftTypeIcao ?? undefined,
    aircraftModel: type ? `${type.manufacturer} ${type.model}` : undefined,
    operation: ac?.defaultOperation ?? (type?.multiPilot ? "multi_pilot" : undefined),
    function: fn,
    ifr: defaultIfrFor(pilot.defaultIfr, type),
    takeoffsDay: 0,
    takeoffsNight: 0,
    landingsDay: 0,
    landingsNight: 0,
    autoLandings: true,
    pilotFlying,
    approaches: [],
    isFstd: false,
  };
  // the calendar names no crew: the next leg of the same duty, on the same aircraft, flies with the same crew
  const prev = ctx.previous;
  const sameDuty =
    !!prev &&
    !prev.deletedAt &&
    !!prev.inUtc &&
    !!input.registration &&
    prev.registration?.toUpperCase().replace(/[^A-Z0-9]/g, "") === input.registration.toUpperCase().replace(/[^A-Z0-9]/g, "") &&
    Date.parse(e.startUtc) - Date.parse(prev.inUtc) >= 0 &&
    Date.parse(e.startUtc) - Date.parse(prev.inUtc) < 14 * 3600_000;
  const crewPic = sameDuty ? crewOf(prev!).find((p) => p.seat === "pic")?.name : undefined;
  const { warnings: _w, ...times } = deriveFlightTimes(input, { airports: lookupAirport, aircraftType: type, aircraft: ac });
  return {
    pilotId: pilot.id,
    date: input.date,
    flightNumber: input.flightNumber,
    source: "roster",
    rosterEventId: e.id,
    depIcao: input.depIcao,
    arrIcao: input.arrIcao,
    aircraftId: input.aircraftId ?? null,
    registration: input.registration,
    aircraftTypeIcao: input.aircraftTypeIcao,
    aircraftModel: input.aircraftModel,
    ...times,
    function: input.function,
    picName: input.function === "PIC" ? "SELF" : captain ? nameOf(captain.name) : crewPic,
    actualImcMin: 0,
    xcMin: 0,
    pilotFlying,
    approaches: [],
    isFstd: false,
    fstdMin: 0,
    crew: rosterCrew.length ? rosterCrew.map((c) => ({ name: nameOf(c.name), role: c.role })) : sameDuty ? (prev!.crew ?? []).filter((m) => m.role !== "PIC") : [],
    remarks: undefined,
    signatureId: null,
    locked: false,
  };
}
