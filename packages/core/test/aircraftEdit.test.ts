import { describe, expect, it } from "vitest";
import { aircraftTypeLabel, planAircraftEdit } from "../src/aircraftEdit";
import type { Aircraft, AircraftType, Flight } from "../src/types";

const type = (icao: string, extra: Partial<AircraftType> = {}) => ({ id: `ref-${icao}`, icao, manufacturer: "Maker", model: icao, engineCount: 1, multiPilot: false, ...extra }) as AircraftType;
const types = [type("DR40"), type("DA42", { engineCount: 2 })];
const acft = (over: Partial<Aircraft> = {}) => ({ id: "a1", registration: "F-GABC", aircraftTypeId: "ref-DR40", defaultOperation: "single_pilot", ...over }) as Aircraft;
const flight = (id: string, over: Partial<Flight> = {}) =>
  ({ id, date: "2026-05-01", registration: "F-GABC", aircraftTypeIcao: "DR40", aircraftModel: "DR40", totalMin: 60, singlePilotSeMin: 60, singlePilotMeMin: 0, multiPilotMin: 0, crew: [], approaches: [], isFstd: false, ...over }) as unknown as Flight;
const ctx = { airports: () => undefined, aircraftType: (i: string) => types.find((t) => t.icao === i) };

describe("the type shown in the aircraft list", () => {
  it("is the record, the designator of the import, what the flights say, else nothing", () => {
    expect(aircraftTypeLabel(acft(), types)).toEqual({ icao: "DR40", name: "Maker DR40" });
    expect(aircraftTypeLabel(acft({ aircraftTypeId: "ref-TB30" }), types)).toEqual({ icao: "TB30" });
    expect(aircraftTypeLabel(acft({ aircraftTypeId: "ref-UNKN" }), types, [flight("1", { aircraftTypeIcao: "C42", aircraftModel: "Ikarus" })])).toEqual({ icao: "C42", name: "Ikarus" });
    expect(aircraftTypeLabel(acft({ aircraftTypeId: "ref-" }), types)).toBeNull();
  });
});

describe("correcting an aircraft", () => {
  it("changes nothing on the flights when only its operator or variant changes", () => {
    expect(planAircraftEdit(acft(), { registration: "f-gabc", type: types[0]! }, [flight("1")], ctx, types).changed).toEqual([]);
  });
  it("gives the new registration to its flights, whatever the dashes, and to no other", () => {
    const p = planAircraftEdit(acft(), { registration: "F-GABD", type: types[0]! }, [flight("1"), flight("2", { registration: "FGABC" }), flight("3", { registration: "F-GXYZ", aircraftId: "a1" })], ctx, types);
    expect(p.changed.map((f) => [f.id, f.registration, f.aircraftId, f.aircraftTypeIcao])).toEqual([["1", "F-GABD", "a1", "DR40"], ["2", "F-GABD", "a1", "DR40"]]);
  });
  it("moves the time to multi-engine with the new type, leaves locked flights and counts signed ones", () => {
    const p = planAircraftEdit(acft(), { registration: "F-GABC", type: types[1]! }, [flight("1", { signatureId: "s" }), flight("2", { locked: true })], ctx, types);
    expect(p.changed).toHaveLength(1);
    expect(p.changed[0]).toMatchObject({ aircraftTypeIcao: "DA42", singlePilotSeMin: 0, singlePilotMeMin: 60 });
    expect([p.locked, p.signed]).toEqual([1, 1]);
  });
});
