import { describe, expect, it } from "vitest";
import { AIRCRAFT_TYPES } from "../../reference-data/src";
import { aircraftTypeName, searchAircraftTypes } from "../src";

const find = (q: string) => searchAircraftTypes(AIRCRAFT_TYPES, q).map((t) => t.icao);

describe("aircraft search", () => {
  it("tells the Citation Latitude (C68A) from the Sovereign (C680)", () => {
    expect(find("latitude")[0]).toBe("C68A");
    expect(find("Citation Latitude")[0]).toBe("C68A");
    expect(find("680A")[0]).toBe("C68A");
    expect(find("C680A")[0]).toBe("C68A");
    expect(find("sovereign")[0]).toBe("C680");
    expect(find("C680")[0]).toBe("C680");
    expect(aircraftTypeName(AIRCRAFT_TYPES, "c68a")).toBe("Cessna Citation Latitude");
  });
  it.each([
    ["a320", "A320"], ["a320 neo", "A20N"], ["a320neo", "A20N"], ["737-800", "B738"], ["boeing 737 800", "B738"], ["dr400", "DR40"], ["pa-28", "P28A"], ["pa28", "P28A"],
    ["phenom 300", "E55P"], ["pc12", "PC12"], ["PC-12", "PC12"], ["king air 200", "BE20"], ["cj3", "C25B"], ["global 6000", "GLEX"], ["falcon 7x", "FA7X"], ["atr 72", "AT76"], ["777-300", "B77W"], ["skyhawk", "C172"], ["da42", "DA42"], ["mustang citation", "C510"],
  ])("finds %s", (q, icao) => expect(find(q)).toContain(icao));
  it("finds nothing for nothing", () => {
    expect(find("  ")).toEqual([]);
    expect(find("zzzz")).toEqual([]);
  });
});
