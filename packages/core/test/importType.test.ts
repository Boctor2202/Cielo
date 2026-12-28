import { describe, expect, it } from "vitest";
import { detectMapping } from "../src/import";

const head = (type: string) => ["Date", "Flight Number", "Registration", type, "Departure", "Arrival", "Out", "In", "Total Block", "PIC Name", "Notes"];
const rows = (v: string) => Array.from({ length: 30 }, () => ["2024-01-02", "AF1234", "F-HGDN", v, "LFPG", "LFMN", "10:00", "11:30", "1:30", "DUPONT", ""]);

describe("the aircraft type column of an imported table", () => {
  it.each(["A318", "A220-300", "Airbus A318", "DA42 VI", "172S", "DA40-NG", "C172/DA40"])("is kept when it holds %s", (v) => {
    for (const h of ["Aircraft Type", "Type", "Aircraft Model", "aircraft_type", "Variant", "Aircraft Variant", "ICAO type"]) expect([h, detectMapping(head(h), rows(v)).type]).toEqual([h, 3]);
  });
  it("is not taken from a column of registrations, times or flight numbers", () => {
    expect(detectMapping(head("Aircraft"), rows("F-HGDX")).type).toBe(-1);
    expect(detectMapping(head("Type"), rows("10:20")).type).toBe(-1);
  });
});
