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

describe("totals after an import", () => {
  it("adds the new flights, sessions and carried totals to the logbook's, apart and together", async () => {
    const { totalsAfterImport } = await import("../src");
    const f = (id: string, totalMin: number, isFstd = false, fstdMin = 0) => ({ id, totalMin, isFstd, fstdMin, deletedAt: null });
    const r = totalsAfterImport([f("a", 60), f("b", 0, true, 90), { ...f("c", 600), deletedAt: "2026-01-01" }], [{ totalMin: 1000, fstdMin: 10 }], [f("n", 120), f("s", 0, true, 30)], [{ totalMin: 500 }], [f("a", 60)]);
    expect(r).toEqual({ flightNow: 1060, flight: 1680, fstdNow: 100, fstd: 130 });
  });
});

describe("review fixes: carried totals", () => {
  it("keeps a real flight whose remark mentions the paper logbook or a deferred defect", async () => {
    const { isOpeningLine, newOpenings } = await import("../src");
    expect(isOpeningLine({ registration: "F-HGDN", remarks: "ADD carried forward", dep: "LFPG", arr: "LFMN" })).toBe(false);
    expect(isOpeningLine({ registration: "F-HGDN", remarks: "signed in paper logbook", dep: "LFPG", arr: "LFMN" })).toBe(false);
    expect(isOpeningLine({ registration: "N/A", remarks: "", dep: "LFPG", arr: "LFMN" })).toBe(false);
    // the same words on a line that is not a flight between two airports, or a sure sign
    expect(isOpeningLine({ remarks: "previous logbook", dep: "", arr: "" })).toBe(true);
    expect(isOpeningLine({ registration: "FICTIF", dep: "LFPN", arr: "LFPN" })).toBe(true);
    expect(isOpeningLine({ remarks: "Entrée fictive, vols avant passage carnet Jeppesen.", dep: "LFPN", arr: "LFPN" })).toBe(true);
    expect(isOpeningLine({ remarks: "vol fictif", dep: "LFPN", arr: "LFPN" })).toBe(true);
    // the same line twice, or already in the app, is added once
    const o = { date: "2008-09-01", totalMin: 123835 } as never;
    expect(newOpenings([], [o, o])).toHaveLength(1);
    expect(newOpenings([{ asOfDate: "2008-09-01", totalMin: 123835 }], [o])).toHaveLength(0);
  });
  it("leaves a line without a readable date among the lines to correct", async () => {
    const { splitOpeningRows } = await import("../src");
    const r = splitOpeningRows([{ input: { date: "", registration: "" }, explicit: { total: 91230 } }]);
    expect(r.opening).toHaveLength(0);
    expect(r.rows).toHaveLength(1);
  });
  it("does not turn a multi-pilot flight single-pilot on a multi-pilot cell left at 0:00", async () => {
    const { applyExplicitOperation } = await import("../src");
    const d = { totalMin: 95, multiPilotMin: 95, singlePilotSeMin: 0, singlePilotMeMin: 0 };
    applyExplicitOperation(d, { multiPilot: 0 });
    expect(d).toEqual({ totalMin: 95, multiPilotMin: 95, singlePilotSeMin: 0, singlePilotMeMin: 0 });
  });
});

describe("takeoffs in the carried totals", () => {
  it("count in the totals, and a re-import gives them to carried totals saved without", async () => {
    const { openingTotals, openingTakeoffsFill } = await import("../src");
    const base = { id: "o", createdAt: "", updatedAt: "", pilotId: "p", asOfDate: "2008-09-01", totalMin: 123835, singlePilotSeMin: 0, singlePilotMeMin: 0, multiPilotMin: 0, picMin: 0, copilotMin: 0, dualMin: 0, instructorMin: 0, nightMin: 0, ifrMin: 0, landingsDay: 1900, landingsNight: 100, fstdMin: 0 };
    expect(openingTotals([{ ...base, takeoffsDay: 1900, takeoffsNight: 100 }] as never)).toMatchObject({ takeoffsDay: 1900, takeoffsNight: 100, landingsDay: 1900 });
    expect(openingTotals([base] as never).takeoffsDay).toBe(0);
    const found = [{ date: "2008-09-01", totalMin: 123835, takeoffsDay: 1900, takeoffsNight: 100 }] as never;
    expect(openingTakeoffsFill([base], found)).toEqual([{ ...base, takeoffsDay: 1900, takeoffsNight: 100 }]);
    // already given takeoffs by the pilot, or another line: left alone
    expect(openingTakeoffsFill([{ ...base, takeoffsDay: 5 }], found)).toEqual([]);
    expect(openingTakeoffsFill([{ ...base, totalMin: 1 }], found)).toEqual([]);
  });
});
