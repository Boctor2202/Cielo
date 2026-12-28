import { normRegistration } from "./aircraftFromFlights";
import { planBulkEdit, type BulkEdit, type BulkEditContext, type BulkEditPlan } from "./bulkEdit";
import type { Aircraft, AircraftType, Flight } from "./types";

/** The aircraft's own type record, by id, else by the designator its id is made of ("ref-DR40"). */
export function aircraftTypeOf(a: Pick<Aircraft, "aircraftTypeId">, types: readonly AircraftType[]): AircraftType | undefined {
  const id = a.aircraftTypeId;
  const code = id.replace(/^ref-/, "").toUpperCase();
  return types.find((t) => !t.deletedAt && t.id === id) ?? (code ? types.find((t) => !t.deletedAt && t.icao.toUpperCase() === code) : undefined);
}

export interface AircraftTypeLabel {
  icao: string;
  /** "Robin DR400"; absent when Geardown does not know the type */
  name?: string;
}
/**
 * What each aircraft is, for the list (by record id): its type, else the designator written at import (a type Geardown
 * has no record of: "TB31"), else what its latest typed flight says. Absent when nothing says it: the pilot is asked
 * to complete it.
 */
export function aircraftTypeLabels(aircraft: readonly Pick<Aircraft, "id" | "registration" | "aircraftTypeId">[], types: readonly AircraftType[], flights: readonly Flight[] = []): Map<string, AircraftTypeLabel> {
  const out = new Map<string, AircraftTypeLabel>();
  const open = new Map<string, string[]>();
  for (const a of aircraft) {
    const type = aircraftTypeOf(a, types);
    const code = a.aircraftTypeId.startsWith("ref-") ? a.aircraftTypeId.slice(4).trim() : "";
    if (type) out.set(a.id, { icao: type.icao, name: [type.manufacturer, type.model].filter(Boolean).join(" ") || undefined });
    else if (code && code !== "UNKN") out.set(a.id, { icao: code });
    else {
      const reg = normRegistration(a.registration);
      open.set(reg, [...(open.get(reg) ?? []), a.id]);
    }
  }
  if (!open.size) return out;
  const last = new Map<string, Flight>();
  for (const f of flights) {
    if (f.deletedAt || f.isFstd || !f.registration || !(f.aircraftTypeIcao || f.aircraftModel)) continue;
    const reg = normRegistration(f.registration);
    if (open.has(reg) && f.date > (last.get(reg)?.date ?? "")) last.set(reg, f);
  }
  for (const [reg, f] of last)
    for (const id of open.get(reg)!) out.set(id, { icao: f.aircraftTypeIcao || f.aircraftModel!, ...(f.aircraftTypeIcao && f.aircraftModel ? { name: f.aircraftModel } : {}) });
  return out;
}
export const aircraftTypeLabel = (a: Pick<Aircraft, "id" | "registration" | "aircraftTypeId">, types: readonly AircraftType[], flights?: readonly Flight[]): AircraftTypeLabel | null =>
  aircraftTypeLabels([a], types, flights).get(a.id) ?? null;

/** The flights logged on an aircraft: linked to its record, or carrying its registration (dashes and case ignored). */
export function flightsOf(a: Pick<Aircraft, "id" | "registration">, flights: readonly Flight[]): Flight[] {
  const reg = normRegistration(a.registration);
  return flights.filter((f) => !f.deletedAt && !f.isFstd && (f.registration ? !!reg && normRegistration(f.registration) === reg : f.aircraftId === a.id));
}

/**
 * Correcting an aircraft: what its flights become. Each flight keeps a copy of the registration and type, so they do
 * not follow by themselves. Only what the pilot changed is written; locked flights are left alone, and signed ones
 * are counted (their signature no longer matches). `into`: the record that already holds the new registration, when
 * there is one (the two become one aircraft).
 */
export function planAircraftEdit(before: Aircraft, after: { registration: string; type: AircraftType }, flights: readonly Flight[], ctx: BulkEditContext, types: readonly AircraftType[], into: string = before.id): BulkEditPlan {
  const registration = after.registration.trim().toUpperCase();
  const newReg = registration !== before.registration.toUpperCase();
  const newType = aircraftTypeOf(before, types)?.id !== after.type.id;
  if (!newReg && !newType) return { changed: [], locked: 0, signed: 0, unchanged: 0 };
  const edit: BulkEdit = {
    kind: "aircraft",
    aircraftId: into,
    ...(newReg ? { registration } : {}),
    ...(newType ? { aircraftTypeIcao: after.type.icao, aircraftModel: after.type.model } : {}),
  };
  const same = (i: string) => (i.toUpperCase() === after.type.icao.toUpperCase() ? after.type : ctx.aircraftType(i));
  return planBulkEdit(flightsOf(before, flights), edit, { ...ctx, aircraftType: same });
}

/** Another record that already holds this registration: correcting a typo in one must not leave the aircraft twice. */
export const aircraftHolding = (registration: string, aircraft: readonly Aircraft[], except: string): Aircraft | undefined =>
  aircraft.find((a) => !a.deletedAt && a.id !== except && normRegistration(a.registration) === normRegistration(registration));
