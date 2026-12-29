import { applyExplicitOperation, type ExplicitTimes } from "./import";
import { deriveFlightTimes, extraFlightFields, type DeriveContext, type FlightFormInput } from "./flight";
import { newId } from "./store";
import type { Aircraft, AircraftType, Flight } from "./types";

/**
 * A logbook entry from a form or a line of a file: its times worked out, then the figures the file writes kept over
 * them. The website's logbook and its public converter both save and print exactly this.
 */
export function assembleFlight(
  input: FlightFormInput,
  opts: {
    airports: DeriveContext["airports"];
    type?: AircraftType;
    aircraft?: Aircraft;
    pilotId: string;
    id?: string;
    existing?: Flight;
    explicit?: ExplicitTimes;
    source?: Flight["source"];
    rosterEventId?: string | null;
    /** the written total always wins, to the minute (a conversion), not only when it is over 5 minutes from the clocks */
    exactTotal?: boolean;
  },
): Flight {
  const { type, aircraft, existing } = opts;
  const d = deriveFlightTimes(input, { airports: opts.airports, aircraftType: type, aircraft });
  const now = new Date().toISOString();
  const ex = opts.explicit ?? {};

  // Files with totals but no clock times, or whose times disagree with the total written: trust the total (the
  // logbook's own figure; a misread or mistyped hour must not add or remove flight time).
  if (ex.total !== undefined && !input.isFstd && (d.totalMin === 0 || Math.abs(d.totalMin - ex.total) > (opts.exactTotal ? 0 : 5))) {
    const total = ex.total;
    d.totalMin = total;
    d.airMin = total;
    const mp =
      ex.multiPilot !== undefined
        ? ex.multiPilot > 0
        : (input.operation ?? aircraft?.defaultOperation ?? (type?.multiPilot ? "multi_pilot" : "single_pilot")) === "multi_pilot";
    d.multiPilotMin = mp ? total : 0;
    d.singlePilotSeMin = !mp && (type?.engineCount ?? 1) <= 1 ? total : 0;
    d.singlePilotMeMin = !mp && (type?.engineCount ?? 1) > 1 ? total : 0;
    const f = input.function;
    d.picMin = f === "PIC" ? total : 0;
    d.picusMin = f === "PICUS" ? total : 0;
    d.copilotMin = f === "SIC" ? total : 0;
    d.dualMin = f === "DUAL" ? total : 0;
    d.instructorMin = f === "FI" ? total : 0;
    d.examinerMin = f === "FE" ? total : 0;
    if (input.ifr && ex.ifr === undefined) d.ifrMin = total;
  }
  applyExplicitOperation(d, ex, input.isFstd);
  d.nightMin = Math.min(d.nightMin, d.totalMin);
  if (ex.ifr !== undefined) d.ifrMin = Math.min(ex.ifr, d.totalMin);
  if (ex.night !== undefined) {
    d.nightMin = Math.min(ex.night, d.totalMin);
    d.nightCalc = "manual";
  }
  if (ex.pic !== undefined) d.picMin = Math.min(ex.pic, d.totalMin);
  if (ex.picus !== undefined) d.picusMin = Math.min(ex.picus, d.totalMin);
  if (ex.copilot !== undefined) d.copilotMin = Math.min(ex.copilot, d.totalMin);
  if (ex.dual !== undefined) d.dualMin = Math.min(ex.dual, d.totalMin);
  if (ex.instructor !== undefined) d.instructorMin = Math.min(ex.instructor, d.totalMin);

  return {
    ...(existing ?? {}),
    id: opts.id ?? newId(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    deletedAt: null,
    pilotId: opts.pilotId,
    date: input.date,
    flightNumber: input.flightNumber?.trim() || undefined,
    operator: input.operator?.trim() || aircraft?.operator?.trim() || undefined,
    source: opts.source ?? existing?.source ?? "manual",
    rosterEventId: opts.rosterEventId ?? existing?.rosterEventId ?? null,
    depIcao: input.depIcao.trim().toUpperCase(),
    arrIcao: input.arrIcao.trim().toUpperCase(),
    outUtc: d.outUtc,
    offUtc: d.offUtc,
    onUtc: d.onUtc,
    inUtc: d.inUtc,
    aircraftId: aircraft?.id ?? null,
    registration: aircraft?.registration ?? input.registration?.toUpperCase(),
    aircraftTypeIcao: type?.icao ?? input.aircraftTypeIcao,
    aircraftModel: type ? `${type.manufacturer} ${type.model}${aircraft?.variant ? ` ${aircraft.variant}` : ""}` : input.aircraftModel,
    totalMin: d.totalMin,
    airMin: d.airMin,
    singlePilotSeMin: d.singlePilotSeMin,
    singlePilotMeMin: d.singlePilotMeMin,
    multiPilotMin: d.multiPilotMin,
    function: input.function,
    picName: input.function === "PIC" ? undefined : input.picName?.trim() || undefined,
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
    nightCalc: d.nightCalc,
    takeoffsDay: d.takeoffsDay,
    takeoffsNight: d.takeoffsNight,
    landingsDay: d.landingsDay,
    landingsNight: d.landingsNight,
    pilotFlying: input.pilotFlying,
    approaches: input.approaches ?? [],
    isFstd: input.isFstd,
    fstdType: input.isFstd ? input.fstdType : undefined,
    fstdQualification: input.isFstd ? input.fstdQualification : undefined,
    fstdMin: input.isFstd ? (input.fstdMin ?? 0) : 0,
    crew: input.crew ?? [],
    remarks: input.remarks?.trim() || undefined,
    ...extraFlightFields(input, d.totalMin),
    loggedShare: input.loggedShare && input.loggedShare < 1 ? input.loggedShare : undefined,
    signatureId: existing?.signatureId ?? null,
    locked: existing?.locked ?? false,
  };
}
