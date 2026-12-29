import { canonicalFlightContent } from "./flight";
import { computeNight } from "./night";
import { minutesBetween } from "./time";
import type { Airport, AircraftType, Approach, CrewMember, Flight, OperationMode, PilotFunction } from "./types";

/**
 * Editing several flights at once (the logbook's selection): one field gets a new value on every flight, and the
 * columns that follow from it are worked out again on each, so every flight stays consistent:
 *  - the function moves the flight time to its column (PIC, co-pilot, PICUS, dual, instructor, examiner);
 *  - pilot flying / monitoring gives or takes the takeoff and landing, by day or by night;
 *  - the operation and the aircraft type split the time between single-pilot single/multi-engine and multi-pilot;
 *  - night is worked out again from the times and the airports;
 *  - the share logged in an augmented crew scales every time of the flight;
 *  - a simulator session logged as a flight becomes a session: its time goes to the FSTD column and leaves every
 *    flight time column (total, single/multi-engine, multi-pilot, functions, night, IFR, cross-country).
 * Locked flights are left as they are. A signed flight that changes no longer matches its signature (the app shows
 * it as not signed any more): the caller warns before.
 */

export type BulkEdit =
  | { kind: "function"; value: PilotFunction }
  | { kind: "picName"; value: string }
  | { kind: "pilotFlying"; value: boolean }
  | { kind: "operation"; value: OperationMode }
  | { kind: "aircraft"; registration?: string; aircraftTypeIcao?: string; aircraftModel?: string; aircraftId?: string | null }
  | { kind: "operator"; value?: string }
  | { kind: "ifr"; value: boolean }
  | { kind: "actualImc"; value: boolean }
  | { kind: "xc"; value: boolean }
  | { kind: "night" }
  | { kind: "loggedShare"; value?: number }
  | { kind: "flightNumber"; value?: string }
  | { kind: "remarks"; mode: "append" | "replace" | "clear"; value?: string }
  | { kind: "crew"; member: CrewMember }
  | { kind: "approach"; approach: Approach }
  | { kind: "fstd"; fstdType?: string };

export type BulkEditKind = BulkEdit["kind"];
export const BULK_EDIT_KINDS: BulkEditKind[] = [
  "function", "picName", "pilotFlying", "operation", "aircraft", "operator", "ifr", "actualImc", "xc", "night", "loggedShare", "flightNumber", "remarks", "crew", "approach", "fstd",
];

export interface BulkEditContext {
  airports: (icao: string) => Airport | undefined;
  /** the aircraft type behind an ICAO designator (engine count, multi-pilot) */
  aircraftType: (icao: string) => AircraftType | undefined;
}

export interface BulkEditPlan {
  /** the flights as they become (only those that change) */
  changed: Flight[];
  /** selected flights left as they are because they are locked */
  locked: number;
  /** changed flights that were signed and whose signed content changes: they will no longer match their signature */
  signed: number;
  /** selected flights for which the change makes no difference */
  unchanged: number;
}

const FUNCTION_COLUMN: Record<PilotFunction, "picMin" | "copilotMin" | "picusMin" | "dualMin" | "instructorMin" | "examinerMin"> = {
  PIC: "picMin",
  SIC: "copilotMin",
  PICUS: "picusMin",
  DUAL: "dualMin",
  FI: "instructorMin",
  FE: "examinerMin",
};

/** The function's column gets the whole flight time, the others nothing (a simulator session logs none of them). */
function functionColumns(f: Flight, fn: PilotFunction): Partial<Flight> {
  const out: Partial<Flight> = { function: fn, picMin: 0, copilotMin: 0, picusMin: 0, dualMin: 0, instructorMin: 0, examinerMin: 0 };
  if (!f.isFstd) out[FUNCTION_COLUMN[fn]] = f.totalMin;
  return out;
}

/** Single-pilot single-engine, single-pilot multi-engine or multi-pilot, from the operation and the type's engines. */
function operationColumns(f: Flight, op: OperationMode, type: AircraftType | undefined): Partial<Flight> {
  if (f.isFstd) return { singlePilotSeMin: 0, singlePilotMeMin: 0, multiPilotMin: 0 };
  if (op === "multi_pilot") return { singlePilotSeMin: 0, singlePilotMeMin: 0, multiPilotMin: f.totalMin };
  const multiEngine = (type?.engineCount ?? (f.singlePilotMeMin > 0 ? 2 : 1)) > 1;
  return { singlePilotSeMin: multiEngine ? 0 : f.totalMin, singlePilotMeMin: multiEngine ? f.totalMin : 0, multiPilotMin: 0 };
}

const operationOf = (f: Flight): OperationMode => (f.multiPilotMin > 0 ? "multi_pilot" : "single_pilot");

/** Night over the block, and whether the takeoff and the landing were at night (null when it cannot be worked out). */
function nightOf(f: Flight, ctx: BulkEditContext) {
  const dep = ctx.airports(f.depIcao);
  const arr = ctx.airports(f.arrIcao);
  if (!dep || !arr || f.isFstd) return null;
  return computeNight({ dep, arr, outUtc: f.outUtc, offUtc: f.offUtc, onUtc: f.onUtc, inUtc: f.inUtc });
}

/** The takeoffs and landings kept in number, set by day or by night as the night calculation says. */
function landingsBy(f: Flight, takeoffs: number, landings: number, ctx: BulkEditContext): Partial<Flight> {
  const n = nightOf(f, ctx);
  // night cannot be worked out (no clock times, an airport the app does not know): the day / night split the pilot
  // logged is kept when the counts are the same, never moved to the day columns
  if (!n && takeoffs === f.takeoffsDay + f.takeoffsNight && landings === f.landingsDay + f.landingsNight)
    return { takeoffsDay: f.takeoffsDay, takeoffsNight: f.takeoffsNight, landingsDay: f.landingsDay, landingsNight: f.landingsNight };
  return {
    takeoffsDay: n?.takeoffAtNight ? 0 : takeoffs,
    takeoffsNight: n?.takeoffAtNight ? takeoffs : 0,
    landingsDay: n?.landingAtNight ? 0 : landings,
    landingsNight: n?.landingAtNight ? landings : 0,
  };
}

const share = (f: Flight) => (f.loggedShare && f.loggedShare > 0 && f.loggedShare < 1 ? f.loggedShare : 1);

/** What one edit makes of one flight (the same object when nothing changes). */
export function applyBulkEdit(f: Flight, e: BulkEdit, ctx: BulkEditContext): Flight {
  let p: Partial<Flight> = {};
  switch (e.kind) {
    case "function":
      p = functionColumns(f, e.value);
      break;
    case "picName":
      p = { picName: e.value.trim() || undefined };
      break;
    case "pilotFlying": {
      if (f.isFstd) {
        p = { pilotFlying: e.value };
        break;
      }
      if (!e.value) p = { pilotFlying: false, takeoffsDay: 0, takeoffsNight: 0, landingsDay: 0, landingsNight: 0 };
      else {
        const to = f.takeoffsDay + f.takeoffsNight || 1;
        const ldg = f.landingsDay + f.landingsNight || 1;
        p = { pilotFlying: true, ...landingsBy(f, to, ldg, ctx) };
      }
      break;
    }
    case "operation":
      p = operationColumns(f, e.value, f.aircraftTypeIcao ? ctx.aircraftType(f.aircraftTypeIcao) : undefined);
      break;
    case "aircraft": {
      const typeIcao = e.aircraftTypeIcao !== undefined ? e.aircraftTypeIcao.trim().toUpperCase() || undefined : f.aircraftTypeIcao;
      const type = typeIcao ? ctx.aircraftType(typeIcao) : undefined;
      p = {
        ...(e.registration !== undefined ? { registration: e.registration.trim().toUpperCase() || undefined } : {}),
        ...(e.aircraftTypeIcao !== undefined ? { aircraftTypeIcao: typeIcao } : {}),
        ...(e.aircraftModel !== undefined ? { aircraftModel: e.aircraftModel.trim() || undefined } : e.aircraftTypeIcao !== undefined && typeIcao !== f.aircraftTypeIcao ? { aircraftModel: type?.model } : {}),
        // another registration is another aircraft: the link to the old one goes, or the flight form would bring
        // its registration and type back at the next save
        ...(e.aircraftId !== undefined ? { aircraftId: e.aircraftId } : e.registration !== undefined && e.registration.trim().toUpperCase() !== (f.registration ?? "") ? { aircraftId: null } : {}),
      };
      // a new type can change single- to multi-engine; a multi-pilot type flown multi-pilot stays so
      if (e.aircraftTypeIcao !== undefined && typeIcao !== f.aircraftTypeIcao) {
        const op: OperationMode = type?.multiPilot ? "multi_pilot" : operationOf(f);
        p = { ...p, ...operationColumns(f, op, type) };
      }
      break;
    }
    case "operator":
      p = { operator: e.value?.trim() || undefined };
      break;
    case "ifr":
      p = { ifrMin: e.value && !f.isFstd ? f.totalMin : 0 };
      break;
    case "actualImc":
      p = { actualImcMin: e.value && !f.isFstd ? f.airMin || f.totalMin : 0 };
      break;
    case "xc":
      p = { xcMin: e.value && !f.isFstd ? f.totalMin : 0 };
      break;
    case "night": {
      const n = nightOf(f, ctx);
      if (!n) break;
      p = {
        nightMin: Math.min(Math.round(n.nightMin * share(f)), f.totalMin),
        nightCalc: "auto",
        ...landingsBy(f, f.takeoffsDay + f.takeoffsNight, f.landingsDay + f.landingsNight, ctx),
      };
      break;
    }
    case "loggedShare": {
      if (f.isFstd) break;
      const next = e.value && e.value > 0 && e.value < 1 ? e.value : 1;
      // the share the flight already has: nothing to work out again (its times stay as the pilot logged them)
      if (next === share(f)) break;
      const block = minutesBetween(f.outUtc ?? f.offUtc ?? null, f.inUtc ?? f.onUtc ?? null);
      // the full block from the clocks when there are any, else from the time logged and the old share
      const full = block > 0 ? block : f.totalMin / share(f);
      const air = f.offUtc && f.onUtc ? minutesBetween(f.offUtc, f.onUtc) : f.airMin / share(f);
      const total = Math.round(full * next);
      const k = f.totalMin > 0 ? total / f.totalMin : 0;
      const scale = (v: number | undefined) => (v ? Math.min(total, Math.round(v * k)) : v);
      p = {
        loggedShare: next < 1 ? next : undefined,
        totalMin: total,
        airMin: Math.round(air * next),
        nightMin: scale(f.nightMin) ?? 0,
        ifrMin: scale(f.ifrMin) ?? 0,
        actualImcMin: scale(f.actualImcMin) ?? 0,
        xcMin: scale(f.xcMin) ?? 0,
        simInstrumentMin: scale(f.simInstrumentMin),
        soloMin: scale(f.soloMin),
        lifusMin: scale(f.lifusMin),
        // each function and operation column keeps its part of the flight (a flight split PIC / co-pilot stays split)
        picMin: scale(f.picMin) ?? 0,
        picusMin: scale(f.picusMin) ?? 0,
        copilotMin: scale(f.copilotMin) ?? 0,
        dualMin: scale(f.dualMin) ?? 0,
        instructorMin: scale(f.instructorMin) ?? 0,
        examinerMin: scale(f.examinerMin) ?? 0,
        singlePilotSeMin: scale(f.singlePilotSeMin) ?? 0,
        singlePilotMeMin: scale(f.singlePilotMeMin) ?? 0,
        multiPilotMin: scale(f.multiPilotMin) ?? 0,
      };
      break;
    }
    case "flightNumber":
      p = { flightNumber: e.value?.trim().toUpperCase() || undefined };
      break;
    case "remarks": {
      const v = e.value?.trim() ?? "";
      const remarks = e.mode === "clear" ? undefined : e.mode === "replace" ? v || undefined : [f.remarks?.trim(), v].filter(Boolean).join(" · ") || undefined;
      p = { remarks };
      break;
    }
    case "crew": {
      const name = e.member.name.trim();
      if (!name || f.crew.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.role === e.member.role)) break;
      p = { crew: [...f.crew, { name, role: e.member.role }] };
      break;
    }
    case "fstd": {
      if (f.isFstd) break;
      // the session time: the flight's time as logged, else its clocks
      const session = f.totalMin || minutesBetween(f.outUtc ?? f.offUtc ?? null, f.inUtc ?? f.onUtc ?? null);
      const zero = { totalMin: 0, airMin: 0, singlePilotSeMin: 0, singlePilotMeMin: 0, multiPilotMin: 0, picMin: 0, picusMin: 0, copilotMin: 0, dualMin: 0, instructorMin: 0, examinerMin: 0, nightMin: 0, ifrMin: 0, actualImcMin: 0, xcMin: 0 };
      p = {
        ...zero,
        isFstd: true,
        fstdMin: session,
        fstdType: e.fstdType?.trim() || f.fstdType || f.aircraftModel || f.aircraftTypeIcao || undefined,
        depIcao: "FSTD",
        arrIcao: "FSTD",
        // the device's identifier stays (EU-A0055…): a later import of the same logbook finds the session
        loggedShare: undefined,
      };
      break;
    }
    case "approach": {
      if (f.isFstd && !e.approach.type) break;
      p = { approaches: [...f.approaches, { ...e.approach, count: Math.max(1, Math.round(e.approach.count || 1)) }] };
      break;
    }
  }
  const next = { ...f, ...p } as Flight;
  return (Object.keys(p) as (keyof Flight)[]).some((k) => JSON.stringify(next[k]) !== JSON.stringify(f[k])) ? next : f;
}

/** The change over a selection: what each flight becomes, and what to tell the pilot before applying it. */
export function planBulkEdit(flights: Flight[], e: BulkEdit, ctx: BulkEditContext): BulkEditPlan {
  const plan: BulkEditPlan = { changed: [], locked: 0, signed: 0, unchanged: 0 };
  for (const f of flights) {
    if (f.deletedAt) continue;
    if (f.locked) {
      plan.locked++;
      continue;
    }
    const next = applyBulkEdit(f, e, ctx);
    if (next === f) {
      plan.unchanged++;
      continue;
    }
    // the operator, for one, is not part of a signed entry: only a change of the signed content counts
    if (f.signatureId && canonicalFlightContent(f) !== canonicalFlightContent(next)) plan.signed++;
    plan.changed.push(next);
  }
  return plan;
}
