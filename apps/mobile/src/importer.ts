/**
 * CSV / text import of past flights (same parser and column detection as the web app: @cielo/core).
 * Picks a file, maps the columns, derives every time with deriveFlightTimes and stores the flights at once.
 */
import { announceGains } from "./gains";
import { airlines } from "./airlines";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import {
  findDuplicate,
  landingsFill, rosterLeftovers, selfSignedIds,
  operationFill, detailsFill, retypeLogbook,
  typeFromText,
  type DuplicateMatch,
  deriveFlightTimes,
  operatorIndex,
  analyseTable,
  newId,
  parseCsv,
  rowsToFlights,
  type AircraftType,
  type Flight,
  type Pilot,
  flightRevision,
  stamp,
  type FlightRevision,
  type ImportedRow,
  type SyncedRecord,
  applyExplicitOperation,
} from "@cielo/core";
import { lookupAirport, toIcao } from "./airports";
import type { SqliteStore } from "./db/sqliteStore";

export interface ImportResult {
  imported: number;
  skipped: number;
  duplicates: number;
  /** ids of the flights saved, to undo this import as a whole */
  ids: string[];
}

/** The flights an import would save (not stored yet), for « Check your totals ». */
export interface PreparedImport {
  pairs: { rowIndex: number; flight: Flight }[];
  duplicates: number[];
  /** the flight each duplicate matches (exactly or very likely) */
  duplicateOf: Record<number, DuplicateMatch>;
  /** flights already logged without takeoffs and landings, completed from the document read again */
  fills: { prev: Flight; next: Flight }[];
  /** roster legs an Air France statement leaves without a match in its period (not flown as planned) */
  leftovers: Flight[];
  skipped: number;
}

export async function pickAndImportCsv(store: SqliteStore, pilot: Pilot, types: AircraftType[], existing: Flight[]): Promise<ImportResult | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "text/plain", "application/vnd.ms-excel", "*/*"], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  const text = await new File(res.assets[0].uri).text();
  const table = parseCsv(text.replace(/^﻿/, ""));
  if (table.length < 2) throw new Error("empty");
  // header row, two-row headers, columns (names + values) and date order detected automatically
  const a = analyseTable(table);
  const parsed = rowsToFlights(a.rows, a.mapping, { dateOrder: a.dateOrder, defaultFunction: pilot.defaultFunction });
  return saveImportedRows(store, pilot, types, existing, parsed, "import");
}

/** Stores reviewed import rows as flights (times derived, the file's totals kept, duplicates skipped). */
export async function saveImportedRows(store: SqliteStore, pilot: Pilot, types: AircraftType[], existing: Flight[], parsed: ImportedRow[], source: Flight["source"]): Promise<ImportResult> {
  return savePrepared(store, await prepareImportedRows(store, pilot, types, existing, parsed, source));
}

/** Saves what prepareImportedRows built (after the pilot checked the totals). */
export async function savePrepared(store: SqliteStore, p: PreparedImport): Promise<ImportResult> {
  const out = p.pairs.map((x) => x.flight);
  if (p.fills.length) {
    await store.bulkPut("flights", p.fills.map((x) => x.next));
    await store.bulkPut("flight_revisions", p.fills.map((x) => stamp({ ...flightRevision(x.prev, x.next, "import")! } as Partial<SyncedRecord>) as unknown as FlightRevision));
  }
  if (out.length) {
    await store.bulkPut("flights", out);
    // one "created by import" entry each in the audit trail
    await store.bulkPut("flight_revisions", out.map((f) => stamp({ ...flightRevision(undefined, f, "import")! } as Partial<SyncedRecord>) as unknown as FlightRevision));
    announceGains(out.map((f) => f.id));
  }
  return { imported: out.length, skipped: p.skipped, duplicates: p.duplicates.length, ids: out.map((f) => f.id) };
}

/** Flights and aircraft whose type is a name instead of a designator, or missing when the logbook gives it: completed. */
export async function repairTypes(store: SqliteStore): Promise<number> {
  const types = (await store.all("aircraft_types")).filter((t) => !t.deletedAt);
  const flights = await store.all("flights");
  const aircraft = await store.all("aircraft");
  const r = retypeLogbook(flights, aircraft, types);
  const byF = new Map(flights.map((f) => [f.id, f]));
  const byA = new Map(aircraft.map((a) => [a.id, a]));
  if (r.flights.length) await store.bulkPut("flights", r.flights.map((x) => stamp({ ...byF.get(x.id)!, aircraftTypeIcao: x.icao, aircraftModel: x.model }) as Flight));
  if (r.aircraft.length) await store.bulkPut("aircraft", r.aircraft.map((x) => stamp({ ...byA.get(x.id)!, aircraftTypeId: x.typeId })) as never);
  return r.flights.length + r.aircraft.length;
}

/** Builds the flights of reviewed rows as they would be saved, without storing them. */
export async function prepareImportedRows(store: SqliteStore, pilot: Pilot, types: AircraftType[], existing: Flight[], parsed: ImportedRow[], source: Flight["source"], opts: { fillLandings?: boolean } = {}): Promise<PreparedImport> {
  const now = new Date().toISOString();
  // the operator of each imported flight, as the logbook recognises it (call sign, aircraft, what it learned)
  const ops = operatorIndex(existing, await store.all("aircraft"), airlines());
  const pairs: PreparedImport["pairs"] = [];
  let pool = existing.filter((e) => !e.deletedAt);
  const dups: number[] = [];
  const duplicateOf: Record<number, DuplicateMatch> = {};
  const fills: PreparedImport["fills"] = [];
  const byId = new Map(existing.map((e) => [e.id, e]));
  const dates: string[] = [];
  const matched: string[] = [];
  // roster legs signed only with the pilot's own signature: the statement may replace them
  const self = opts.fillLandings ? selfSignedIds(existing, await store.all("signatures"), pilot) : new Set<string>();
  let skipped = 0;
  for (const r of parsed) {
    if (!r.input || r.errors.length) {
      skipped++;
      continue;
    }
    const input = { ...r.input, depIcao: toIcao(r.input.depIcao), arrIcao: toIcao(r.input.arrIcao) };
    // a designator, or the name a logbook file wrote ("172, P172, R172, Skyhawk", "EMB 500")
    const typeIcao = input.aircraftTypeIcao ? types.find((t) => t.icao.toUpperCase() === input.aircraftTypeIcao!.toUpperCase())?.icao ?? typeFromText(input.aircraftTypeIcao, types) : undefined;
    const type = typeIcao ? types.find((t) => t.icao === typeIcao) : undefined;
    const d = deriveFlightTimes(input, { airports: lookupAirport, aircraftType: type });
    const ex = r.explicit;
    // no clock times, or times that disagree with the total written: the logbook's total is kept
    if (ex.total !== undefined && !input.isFstd && (d.totalMin === 0 || Math.abs(d.totalMin - ex.total) > 5)) {
      d.totalMin = d.airMin = ex.total;
      const mp = ex.multiPilot !== undefined ? ex.multiPilot > 0 : !!type?.multiPilot;
      d.multiPilotMin = mp ? ex.total : 0;
      d.singlePilotSeMin = !mp && (type?.engineCount ?? 1) <= 1 ? ex.total : 0;
      d.singlePilotMeMin = !mp && (type?.engineCount ?? 1) > 1 ? ex.total : 0;
      d.picMin = input.function === "PIC" ? ex.total : 0;
      d.picusMin = input.function === "PICUS" ? ex.total : 0;
      d.copilotMin = input.function === "SIC" ? ex.total : 0;
      d.dualMin = input.function === "DUAL" ? ex.total : 0;
      d.instructorMin = input.function === "FI" ? ex.total : 0;
      d.examinerMin = input.function === "FE" ? ex.total : 0;
      if (input.ifr && ex.ifr === undefined) d.ifrMin = ex.total;
    }
    applyExplicitOperation(d, ex, input.isFstd);
    d.nightMin = Math.min(d.nightMin, d.totalMin);
    if (ex.night !== undefined) d.nightMin = Math.min(ex.night, d.totalMin);
    if (ex.ifr !== undefined) d.ifrMin = Math.min(ex.ifr, d.totalMin);
    if (ex.pic !== undefined) d.picMin = Math.min(ex.pic, d.totalMin);
    if (ex.copilot !== undefined) d.copilotMin = Math.min(ex.copilot, d.totalMin);
    if (ex.dual !== undefined) d.dualMin = Math.min(ex.dual, d.totalMin);
    if (ex.instructor !== undefined) d.instructorMin = Math.min(ex.instructor, d.totalMin);
    if (ex.picus !== undefined) d.picusMin = Math.min(ex.picus, d.totalMin);
    const f: Flight = {
      id: newId(),
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      pilotId: pilot.id,
      date: input.date,
      flightNumber: input.flightNumber || undefined,
      source,
      rosterEventId: null,
      depIcao: input.depIcao,
      arrIcao: input.arrIcao,
      outUtc: d.outUtc,
      offUtc: d.offUtc,
      onUtc: d.onUtc,
      inUtc: d.inUtc,
      aircraftId: null,
      registration: input.registration?.toUpperCase(),
      aircraftTypeIcao: type?.icao ?? input.aircraftTypeIcao,
      aircraftModel: type ? `${type.manufacturer} ${type.model}` : input.aircraftModel,
      totalMin: d.totalMin,
      airMin: d.airMin,
      singlePilotSeMin: d.singlePilotSeMin,
      singlePilotMeMin: d.singlePilotMeMin,
      multiPilotMin: d.multiPilotMin,
      function: input.function,
      picName: input.picName || undefined,
      picMin: d.picMin,
      picusMin: d.picusMin,
      copilotMin: d.copilotMin,
      dualMin: d.dualMin,
      instructorMin: d.instructorMin,
      examinerMin: d.examinerMin,
      nightMin: d.nightMin,
      ifrMin: d.ifrMin,
      actualImcMin: Math.min(input.actualImcMin ?? 0, d.totalMin),
      xcMin: Math.min(input.xcMin ?? 0, d.totalMin),
      nightCalc: ex.night !== undefined ? "manual" : d.nightCalc,
      takeoffsDay: d.takeoffsDay,
      takeoffsNight: d.takeoffsNight,
      landingsDay: d.landingsDay,
      landingsNight: d.landingsNight,
      pilotFlying: input.pilotFlying,
      approaches: [],
      isFstd: input.isFstd,
      fstdType: input.isFstd ? input.fstdType : undefined,
      fstdMin: input.isFstd ? (input.fstdMin ?? 0) : 0,
      crew: input.crew ?? [],
      remarks: input.remarks || undefined,
      lifusMin: Math.min(input.lifusMin ?? 0, d.totalMin) || undefined,
      hudTakeoffs: input.hudTakeoffs || undefined,
      hudLandings: input.hudLandings || undefined,
      signatureId: null,
      locked: false,
    };
    if (!f.operator && !f.isFstd) f.operator = ops.of(f);
    // already in the logbook (one logbook flight per row, the rows of the file never compared with each other):
    // left out unless the pilot keeps it
    const m = findDuplicate(f, pool);
    if (m) pool = pool.filter((e) => e.id !== m.flight.id);
    if (m) matched.push(m.flight.id);
    if (!f.isFstd) dates.push(f.date);
    if (m && !("keepDuplicate" in r && (r as { keepDuplicate?: boolean }).keepDuplicate)) {
      dups.push(r.rowIndex);
      duplicateOf[r.rowIndex] = m;
      const prev = byId.get(m.flight.id);
      // only an Air France EP4/EP5: its SAB code says who took off and landed
      const landed = opts.fillLandings && prev ? landingsFill(f, prev, now, !!input.autoLandings, self.has(prev.id), true) : null;
      // a file that writes the single-/multi-engine and multi-pilot split: kept over the one an earlier import worked out
      const hasSplit = (ex.multiPilot ?? 0) > 0 || (ex.singleEngine ?? 0) > 0 || (ex.multiEngine ?? 0) > 0;
      const timed = (prev && hasSplit ? operationFill(f, landed ?? prev, now) : null) ?? landed;
      // what the logbook lacks and the file gives: the other pilots, flight number, remarks…
      const next = (prev ? detailsFill(f, timed ?? prev, now, ex) : null) ?? timed;
      if (prev && next) fills.push({ prev, next });
      continue;
    }
    pairs.push({ rowIndex: r.rowIndex, flight: f });
  }
  // an Air France statement holds every leg of its period: the roster legs it does not hold did not fly as planned
  const leftovers = opts.fillLandings ? rosterLeftovers(dates, matched, existing, self) : [];
  return { pairs, duplicates: dups, duplicateOf, fills, leftovers, skipped };
}
