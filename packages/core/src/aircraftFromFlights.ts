import type { Aircraft, AircraftType, Flight, OperationMode } from "./types";

/** A registration as compared: capitals, letters and digits only ("f-hgdn" and "FHGDN" are the same aircraft). */
export const normRegistration = (r: string) => r.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Something that reads as a registration (not "SIM", a dash or a sentence typed in the field). */
const looksLikeRegistration = (r: string) => {
  const n = normRegistration(r);
  return n.length >= 3 && n.length <= 8 && /[A-Z]/.test(n) && !/^(SIM|FSTD|FFS|FTD|FNPT|ATD|NONE|NA|TBA|TBD|XXX+)$/.test(n);
};

/**
 * The same id on every device for the aircraft a pilot's logbook gives a registration (so two devices filling the
 * list at once write the same record, never two): a UUID drawn from the pilot and the registration.
 */
export function aircraftIdFor(pilotId: string, registration: string): string {
  const text = `${pilotId}|aircraft|${normRegistration(registration)}`;
  const words: number[] = [];
  for (let seed = 0; seed < 4; seed++) {
    // FNV-1a, a different start for each 32-bit word
    let h = (0x811c9dc5 ^ Math.imul(seed + 1, 0x9e3779b1)) >>> 0;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    words.push(h);
  }
  const hex = words.map((w) => w.toString(16).padStart(8, "0")).join("");
  // shaped as a version-4 UUID (the database column takes only UUIDs)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/**
 * The aircraft the logbook flies that have no record yet: one per registration found in the flights (simulator
 * sessions aside), with the type, operator and crew mode of its latest flight. A registration whose record the pilot
 * deleted is left alone. A type the app does not know is kept as written ("ref-XYZ"), a missing one as "ref-UNKN": the
 * aircraft is on the list, marked as to be completed, instead of being silently left out.
 */
export function aircraftFromFlights(flights: Flight[], aircraft: Aircraft[], types: AircraftType[], pilotId: string): Omit<Aircraft, "createdAt" | "updatedAt" | "deletedAt">[] {
  const known = new Set(aircraft.map((a) => normRegistration(a.registration)));
  const typeOf = new Map<string, AircraftType>();
  // the pilot's own type first, then the reference one
  for (const t of types) if (!t.deletedAt && (!typeOf.has(t.icao) || t.ownerPilotId)) typeOf.set(t.icao, t);
  const latest = new Map<string, { f: Flight; multi: number; n: number }>();
  for (const f of flights) {
    if (f.deletedAt || f.isFstd || !f.registration || !looksLikeRegistration(f.registration)) continue;
    const k = normRegistration(f.registration);
    if (known.has(k)) continue;
    const e = latest.get(k);
    const at = f.outUtc ?? f.date;
    if (!e) latest.set(k, { f, multi: f.multiPilotMin > 0 ? 1 : 0, n: 1 });
    else {
      e.n++;
      if (f.multiPilotMin > 0) e.multi++;
      // the latest flight with a type gives the type
      if ((at > (e.f.outUtc ?? e.f.date) && f.aircraftTypeIcao) || !e.f.aircraftTypeIcao) e.f = f;
    }
  }
  const out: Omit<Aircraft, "createdAt" | "updatedAt" | "deletedAt">[] = [];
  for (const [, { f, multi, n }] of latest) {
    const type = f.aircraftTypeIcao ? typeOf.get(f.aircraftTypeIcao.toUpperCase()) : undefined;
    const mode: OperationMode = type?.multiPilot || multi * 2 > n ? "multi_pilot" : "single_pilot";
    out.push({
      id: aircraftIdFor(pilotId, f.registration!),
      pilotId,
      registration: f.registration!.trim().toUpperCase(),
      aircraftTypeId: type?.id ?? `ref-${f.aircraftTypeIcao?.trim().toUpperCase() || "UNKN"}`,
      defaultOperation: mode,
      ...(f.operator ? { operator: f.operator } : {}),
    });
  }
  return out.sort((a, b) => a.registration.localeCompare(b.registration));
}
