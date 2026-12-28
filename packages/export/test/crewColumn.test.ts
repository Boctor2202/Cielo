import { describe, expect, it } from "vitest";
import { detectMapping, type Flight } from "@cielo/core";
import { flightsToRows, TABULAR_HEADERS } from "../src/tabular";

describe("the crew in the table exports", () => {
  it("lists the crew last, one cell a header", () => {
    const f = { date: "2026-12-01", depIcao: "LFPO", arrIcao: "LFMN", function: "PIC", crew: [{ name: "Jane Roe", role: "SIC" }, { name: "Ann Lee", role: "CREW" }] } as Flight;
    const row = flightsToRows([f])[0]!;
    expect(row).toHaveLength(TABULAR_HEADERS.length);
    expect(row.at(-1)).toBe("Jane Roe (SIC); Ann Lee (CREW)");
  });
  it("is not taken for another field when the file is imported again", () => {
    const at = TABULAR_HEADERS.length - 1;
    const f = { date: "2026-12-01", depIcao: "LFPO", arrIcao: "LFMN", function: "PIC", totalMin: 60, crew: [{ name: "Jane Roe", role: "SIC" }] } as Flight;
    const map = detectMapping([...TABULAR_HEADERS], [flightsToRows([f])[0]!.map(String)]);
    expect(Object.values(map)).not.toContain(at);
  });
});
