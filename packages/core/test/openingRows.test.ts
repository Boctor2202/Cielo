import { describe, expect, it } from "vitest";
import { splitOpeningRows } from "../src";

const row = (i: number, input: Record<string, unknown>, explicit: Record<string, number>) => ({ rowIndex: i, input: { date: "2008-09-01", ...input } as never, explicit, errors: [] });

describe("previous-logbook lines in an import, whatever the format", () => {
  it("takes out a fictitious line and a total no flight can reach, keeps the flights", () => {
    const r = splitOpeningRows([
      row(1, { registration: "FICTIF", aircraftTypeIcao: "FICTIF", remarks: "Entrée fictive", landingsDay: 1900, landingsNight: 100 }, { total: 123835, pic: 112853, dual: 10982, instructor: 84000, night: 4860, ifr: 29057 }),
      row(2, { registration: "F-HAMP" }, { total: 165, pic: 165 }),
      row(3, { registration: "", remarks: "Totaux carnet papier" }, { total: 30000, pic: 20000, copilot: 10000 }),
      row(4, { registration: "F-GBFV", remarks: "Panne fictive moteur" }, { total: 70, pic: 70 }),
      row(5, { registration: "" }, { total: 50000, pic: 50000 }),
    ]);
    expect(r.rows.map((x) => x.rowIndex)).toEqual([2, 4]);
    expect(r.opening.map((o) => [o.totalMin, o.picMin, o.dualMin, o.copilotMin, o.instructorMin, o.landingsDay])).toEqual([
      [123835, 112853, 10982, 0, 84000, 1900],
      [30000, 20000, 0, 10000, 0, 0],
      [50000, 50000, 0, 0, 0, 0],
    ]);
  });
});
