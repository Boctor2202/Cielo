import { describe, expect, it } from "vitest";
import { applyBulkEdit, planBulkEdit, type BulkEditContext, type Flight } from "../src";

const AP: Record<string, { icao: string; lat: number; lon: number }> = { LFPG: { icao: "LFPG", lat: 49.01, lon: 2.55 }, LFMN: { icao: "LFMN", lat: 43.66, lon: 7.22 } };
const TYPES: Record<string, { icao: string; engineCount: number; multiPilot: boolean; model: string }> = {
  A320: { icao: "A320", engineCount: 2, multiPilot: true, model: "A320" },
  C172: { icao: "C172", engineCount: 1, multiPilot: false, model: "172" },
  PA34: { icao: "PA34", engineCount: 2, multiPilot: false, model: "Seneca" },
};
const ctx: BulkEditContext = { airports: (i) => AP[i] as never, aircraftType: (i) => TYPES[i] as never };

const flight = (o: Partial<Flight> = {}): Flight =>
  ({
    id: "f1", pilotId: "p", date: "2026-11-28", source: "manual", depIcao: "LFPG", arrIcao: "LFMN",
    outUtc: "2026-11-28T07:10:00.000Z", offUtc: "2026-11-28T07:25:00.000Z", onUtc: "2026-11-28T08:25:00.000Z", inUtc: "2026-11-28T08:35:00.000Z",
    aircraftTypeIcao: "A320", registration: "F-HGDN", totalMin: 85, airMin: 60, singlePilotSeMin: 0, singlePilotMeMin: 0, multiPilotMin: 85,
    function: "SIC", picMin: 0, picusMin: 0, copilotMin: 85, dualMin: 0, instructorMin: 0, examinerMin: 0,
    nightMin: 0, ifrMin: 85, actualImcMin: 0, xcMin: 0, nightCalc: "auto",
    takeoffsDay: 1, takeoffsNight: 0, landingsDay: 1, landingsNight: 0, pilotFlying: true,
    approaches: [], isFstd: false, fstdMin: 0, crew: [], locked: false, signatureId: null, ...o,
  }) as Flight;

describe("bulk edit", () => {
  it("moves the flight time to the new function's column", () => {
    const f = applyBulkEdit(flight(), { kind: "function", value: "PIC" }, ctx);
    expect([f.function, f.picMin, f.copilotMin, f.totalMin]).toEqual(["PIC", 85, 0, 85]);
  });
  it("gives or takes the takeoff and landing with pilot flying, by day or by night", () => {
    const pm = applyBulkEdit(flight(), { kind: "pilotFlying", value: false }, ctx);
    expect([pm.takeoffsDay, pm.landingsDay, pm.pilotFlying]).toEqual([0, 0, false]);
    const night = flight({ pilotFlying: false, takeoffsDay: 0, landingsDay: 0, outUtc: "2026-11-28T20:10:00.000Z", offUtc: "2026-11-28T20:25:00.000Z", onUtc: "2026-11-28T21:25:00.000Z", inUtc: "2026-11-28T21:35:00.000Z" });
    const pf = applyBulkEdit(night, { kind: "pilotFlying", value: true }, ctx);
    expect([pf.takeoffsNight, pf.landingsNight, pf.takeoffsDay, pf.landingsDay]).toEqual([1, 1, 0, 0]);
  });
  it("splits single-pilot time by engines, and keeps multi-pilot types multi-pilot", () => {
    const sp = applyBulkEdit(flight(), { kind: "operation", value: "single_pilot" }, ctx);
    expect([sp.singlePilotMeMin, sp.multiPilotMin]).toEqual([85, 0]);
    const c172 = applyBulkEdit(flight({ multiPilotMin: 0, singlePilotMeMin: 85 }), { kind: "aircraft", aircraftTypeIcao: "c172" }, ctx);
    expect([c172.aircraftTypeIcao, c172.aircraftModel, c172.singlePilotSeMin, c172.singlePilotMeMin]).toEqual(["C172", "172", 85, 0]);
  });
  it("sets IFR, IMC and cross-country on or off, recomputes night, rescales an augmented-crew share", () => {
    expect(applyBulkEdit(flight(), { kind: "ifr", value: false }, ctx).ifrMin).toBe(0);
    expect(applyBulkEdit(flight(), { kind: "actualImc", value: true }, ctx).actualImcMin).toBe(60);
    const night = applyBulkEdit(flight({ outUtc: "2026-11-28T20:10:00.000Z", offUtc: "2026-11-28T20:25:00.000Z", onUtc: "2026-11-28T21:25:00.000Z", inUtc: "2026-11-28T21:35:00.000Z" }), { kind: "night" }, ctx);
    expect([night.nightMin, night.takeoffsNight, night.landingsNight]).toEqual([85, 1, 1]);
    const half = applyBulkEdit(flight(), { kind: "loggedShare", value: 0.5 }, ctx);
    expect([half.totalMin, half.copilotMin, half.multiPilotMin, half.ifrMin, half.airMin, half.loggedShare]).toEqual([43, 43, 43, 43, 30, 0.5]);
    const back = applyBulkEdit(half, { kind: "loggedShare", value: undefined }, ctx);
    expect([back.totalMin, back.loggedShare]).toEqual([85, undefined]);
  });
  it("edits remarks, crew, approaches and names", () => {
    const r = applyBulkEdit(flight({ remarks: "Line check" }), { kind: "remarks", mode: "append", value: "Snow" }, ctx);
    expect(r.remarks).toBe("Line check · Snow");
    expect(applyBulkEdit(r, { kind: "remarks", mode: "clear" }, ctx).remarks).toBeUndefined();
    const c = applyBulkEdit(flight(), { kind: "crew", member: { name: "A. Martin", role: "PIC" } }, ctx);
    expect(applyBulkEdit(c, { kind: "crew", member: { name: "a. martin", role: "PIC" } }, ctx)).toBe(c);
    expect(applyBulkEdit(flight(), { kind: "approach", approach: { type: "ILS CAT I", count: 1, airport: "LFMN" } }, ctx).approaches).toHaveLength(1);
  });
  it("plans over a selection: locked left out, signed counted, no-ops not rewritten", () => {
    const p = planBulkEdit([flight(), flight({ id: "f2", locked: true }), flight({ id: "f3", signatureId: "s" }), flight({ id: "f4", function: "PIC", copilotMin: 0, picMin: 85 })], { kind: "function", value: "PIC" }, ctx);
    expect([p.changed.map((f) => f.id), p.locked, p.signed, p.unchanged]).toEqual([["f1", "f3"], 1, 1, 1]);
  });
});

describe("a simulator session logged as a flight", () => {
  const sim = flight({ registration: "EU-A0055", aircraftTypeIcao: "C525", aircraftModel: "C525 M2", totalMin: 120, multiPilotMin: 0, singlePilotMeMin: 120, function: "DUAL", copilotMin: 0, dualMin: 120, ifrMin: 120 });
  it("becomes a session: its time in the simulator column, none left in flight time", async () => {
    const s = applyBulkEdit(sim, { kind: "fstd", fstdType: "FFS C525" }, ctx);
    expect(s).toMatchObject({ isFstd: true, fstdMin: 120, fstdType: "FFS C525", totalMin: 0, singlePilotMeMin: 0, dualMin: 0, ifrMin: 0, depIcao: "FSTD", registration: "EU-A0055" });
    expect(applyBulkEdit(sim, { kind: "fstd" }, ctx).fstdType).toBe("C525 M2");
    // the same logbook imported again: the line is that session, not a new flight
    const { findDuplicate } = await import("../src/duplicates");
    expect(findDuplicate({ ...sim, id: "new" }, [s])?.kind).toBe("exact");
    expect(findDuplicate({ ...sim, id: "new", registration: "F-HBTV" }, [s])).toBeNull();
  });
});

describe("review fixes: bulk edit", () => {
  it("keeps night landings when night cannot be worked out", () => {
    const f = flight({ depIcao: "ZZZZ", arrIcao: "ZZZZ", outUtc: null, offUtc: null, onUtc: null, inUtc: null, takeoffsDay: 0, takeoffsNight: 1, landingsDay: 0, landingsNight: 1 });
    const g = applyBulkEdit(f, { kind: "pilotFlying", value: true }, ctx);
    expect([g.takeoffsNight, g.landingsNight, g.landingsDay]).toEqual([1, 1, 0]);
  });
  it("leaves a flight alone when the share asked is the one it has, and keeps split functions", () => {
    const whole = flight({ totalMin: 70 });
    expect(applyBulkEdit(whole, { kind: "loggedShare", value: undefined }, ctx)).toBe(whole);
    const split = flight({ totalMin: 85, picMin: 30, copilotMin: 55 });
    const half = applyBulkEdit(split, { kind: "loggedShare", value: 0.5 }, ctx);
    expect(half.picMin).toBeGreaterThan(0);
    expect(half.copilotMin).toBeGreaterThan(half.picMin);
  });
  it("drops the link to the old aircraft when the registration changes", () => {
    const g = applyBulkEdit(flight({ aircraftId: "a1" }), { kind: "aircraft", registration: "F-HGDX" }, ctx);
    expect([g.registration, g.aircraftId]).toEqual(["F-HGDX", null]);
  });
});
