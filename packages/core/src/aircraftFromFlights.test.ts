import { describe, expect, it } from "vitest";
import { aircraftFromFlights, aircraftIdFor } from "./aircraftFromFlights";
import type { Aircraft, AircraftType, Flight } from "./types";

const type = (id: string, icao: string, multiPilot = false) => ({ id, icao, manufacturer: "X", model: icao, category: "airplane", engineType: "jet", engineCount: 2, multiPilot, createdAt: "", updatedAt: "", deletedAt: null }) as unknown as AircraftType;
const flight = (registration: string, date: string, icao?: string, extra: Partial<Flight> = {}) => ({ id: `${registration}${date}`, date, registration, aircraftTypeIcao: icao, isFstd: false, multiPilotMin: 0, deletedAt: null, ...extra }) as unknown as Flight;

describe("aircraft from the flights", () => {
  const types = [type("t320", "A320", true), type("t172", "C172")];
  it("makes one record per registration, with the type of its latest flight", () => {
    const out = aircraftFromFlights([flight("F-HGDN", "2024-01-01", "A320", { operator: "Skyline" }), flight("f-hgdn", "2023-01-01", "A320"), flight("F-GBQA", "2022-05-01", "C172")], [], types, "p1");
    expect(out.map((a) => [a.registration, a.aircraftTypeId, a.defaultOperation, a.operator])).toEqual([
      ["F-GBQA", "t172", "single_pilot", undefined],
      ["F-HGDN", "t320", "multi_pilot", "Skyline"],
    ]);
    expect(out[1]!.id).toBe(aircraftIdFor("p1", "FHGDN"));
    expect(out[1]!.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it("leaves known (or deleted) aircraft, simulators and non-registrations alone", () => {
    const known = [{ registration: "F-HGDN", deletedAt: "2024-01-01" }] as unknown as Aircraft[];
    const out = aircraftFromFlights([flight("FHGDN", "2024-01-01", "A320"), flight("SIM", "2024-01-01", "A320"), flight("F-SIMU", "2024-01-01", "A320", { isFstd: true })], known, types, "p1");
    expect(out).toEqual([]);
  });
  it("lists an aircraft whose type is unknown or missing, to be completed", () => {
    const out = aircraftFromFlights([flight("N12345", "2024-01-01", "ZZZZ"), flight("F-GABC", "2024-01-01")], [], types, "p1");
    expect(out.map((a) => [a.registration, a.aircraftTypeId, a.defaultOperation])).toEqual([["F-GABC", "ref-UNKN", "single_pilot"], ["N12345", "ref-ZZZZ", "single_pilot"]]);
  });
  it("gives the same id on every device", () => {
    expect(aircraftIdFor("p1", "F-HGDN")).toBe(aircraftIdFor("p1", "fhgdn"));
    expect(aircraftIdFor("p1", "F-HGDN")).not.toBe(aircraftIdFor("p2", "F-HGDN"));
  });
});
