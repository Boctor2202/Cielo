import { describe, expect, it } from "vitest";
import { AIRCRAFT_TYPES } from "../../reference-data/src";
import { retypeLogbook, typeFromText } from "../src/typeMatch";

const f = (id: string, registration: string, icao?: string, over = {}) => ({ id, registration, aircraftTypeIcao: icao, ...over });

describe("missing aircraft types", () => {
  it("each designator is on the list once", () => {
    const codes = AIRCRAFT_TYPES.map((t) => t.icao);
    expect(new Set(codes).size).toBe(codes.length);
  });
  it.each([["TRIN", "TB20"], ["CP10", "CAP2"], ["DA7X", "FA7X"], ["P2010", "TWEN"], ["A210", "AAT3"], ["A220-300", "BCS3"], ["Airbus A220-300", "BCS3"], ["A318-111", "A318"], ["A320-214", "A320"], ["B777-300ER", "B77W"], ["737-800", "B738"], ["DA40 NG", "DA40"], ["172S", "C172"], ["GLID", "GLID"], ["C525", "C525"], ["C525 M2", "C25M"], ["C525 CJ1", "C525"], ["CE-525B CJ3+", "C25B"], ["C525A", "C25A"], ["Cessna 525 CJ4", "C25C"], ["SVNH", "SVNH"]])("%s", (text, icao) => expect(typeFromText(text, AIRCRAFT_TYPES)).toBe(icao));
  it("come from the aircraft's record, else from its other flights, and go to its record", () => {
    const r = retypeLogbook(
      [f("1", "F-GABC"), f("2", "FGABC", "DR40"), f("3", "F-HXYZ"), f("4", "F-HXYZ", undefined, { signatureId: "s" }), f("5", "F-ZZZZ"), f("6", "", undefined, { aircraftModel: "P2010" })],
      [{ id: "a", registration: "F-HXYZ", aircraftTypeId: "ref-C510" }, { id: "b", registration: "F-GABC", aircraftTypeId: "ref-UNKN" }],
      AIRCRAFT_TYPES,
    );
    expect(r.flights.map((x) => [x.id, x.icao])).toEqual([["1", "DR40"], ["3", "C510"], ["6", "TWEN"]]);
    expect(r.aircraft).toEqual([{ id: "b", typeId: "ref-DR40" }]);
  });
  it("are left missing when the flights of a registration disagree, and on simulators", () => {
    const r = retypeLogbook([f("1", "F-GABC"), f("2", "F-GABC", "DR40"), f("3", "F-GABC", "C172"), f("4", "SIM1", undefined, { isFstd: true }), f("5", "SIM1", "A320", { isFstd: true })], [], AIRCRAFT_TYPES);
    expect(r).toEqual({ flights: [], aircraft: [] });
  });
});
