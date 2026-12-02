import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legsToRows, parseLogTenEasa } from "../src";

// the text of a LogTen "EASA-FCL Compliant" export (A4, 16 lines), names and registrations replaced
const pages = JSON.parse(readFileSync(new URL("./fixtures-logten-easa.json", import.meta.url), "utf8"));

describe("LogTen EASA-FCL PDF", () => {
  const r = parseLogTenEasa(pages)!;
  it("reads every flight of the two facing pages, checked against the page totals", () => {
    expect(r.legs).toHaveLength(14);
    expect(r.checked).toEqual({ pages: 2, mismatches: 0 });
    const sum = (k: "totalMin" | "nightMin" | "ifrMin" | "picMin" | "multiPilotMin") => r.legs.reduce((s, l) => s + (l[k] ?? 0), 0);
    expect([sum("totalMin"), sum("nightMin"), sum("ifrMin"), sum("picMin"), sum("multiPilotMin")]).toEqual([19 * 60 + 30, 4 * 60 + 5, 18 * 60 + 48, 13 * 60 + 33, 17 * 60 + 5]);
  });
  it("reads a line in full: times, takeoffs and landings by day and night, remarks", () => {
    expect(r.legs[0]).toMatchObject({ date: "2026-10-09", dep: "LFPB", arr: "LFLS", out: "05:00", in: "06:20", totalMin: 80, nightMin: 26, takeoffsNight: 1, landingsDay: 1, registration: "F-HGDN", aircraftType: "C510", function: "PIC" });
    expect(r.legs[13]).toMatchObject({ date: "2026-10-29", ifrMin: 30, picMin: 72, instructorMin: 72, function: "FI", remarks: "TRI Base training" });
    expect(r.legs[8]!.remarks).toBe("SPO");
  });
  it("gives the totals carried from the previous pages", () => {
    expect(r.previous).toEqual({ totalMin: 2950 * 60 + 28, landingsDay: 3559, landingsNight: 192 });
  });
  it("makes import rows with the document's takeoffs and times", () => {
    const [row] = legsToRows(r.legs, (c) => c, { function: "SIC", pilotFlying: false });
    expect(row!.errors).toEqual([]);
    expect(row!.input).toMatchObject({ takeoffsNight: 1, takeoffsDay: 0, landingsDay: 1, function: "PIC" });
    expect(row!.explicit).toMatchObject({ total: 80, night: 26, pic: 80, multiPilot: 80 });
  });
});

// two spreads of a real export (simulator sessions; a takeoff count run into a name), names, registrations and remarks replaced
describe("LogTen EASA PDF: simulator sessions and glued counts", () => {
  const pages = JSON.parse(readFileSync(new URL("./fixtures-logten-sim.json", import.meta.url), "utf8"));
  const r = parseLogTenEasa(pages)!;
  it("reads the simulator sessions, dated on the right page, with their takeoffs and landings", () => {
    const sims = r.legs.filter((l) => l.fstdMin);
    expect(sims).toHaveLength(9);
    expect(sims.find((l) => l.date === "2010-05-19")).toMatchObject({ date: "2010-05-19", fstdMin: 90, fstdType: "C510", takeoffsDay: 1, landingsDay: 1, registration: "FS001" });
  });
  it("reads a takeoff count run into the PIC name", () => {
    const leg = r.legs.find((l) => l.date === "2017-01-22")!;
    expect(leg).toMatchObject({ picName: "PILOTC Test", takeoffsDay: 1, landingsDay: 1 });
  });
  it("matches every page's totals", () => {
    expect(r.checked.mismatches).toBe(0);
  });
});

describe("the single-/multi-engine and multi-pilot split written in a file", () => {
  it("is kept over the one worked out from an aircraft type the app may not know", async () => {
    const { applyExplicitOperation } = await import("../src");
    const d = () => ({ totalMin: 60, multiPilotMin: 0, singlePilotSeMin: 60, singlePilotMeMin: 0 });
    const me = d();
    applyExplicitOperation(me, { multiPilot: 0, singleEngine: 0, multiEngine: 60 });
    expect(me).toMatchObject({ singlePilotSeMin: 0, singlePilotMeMin: 60, multiPilotMin: 0 });
    const mp = d();
    applyExplicitOperation(mp, { multiPilot: 60, singleEngine: 0, multiEngine: 0 });
    expect(mp).toMatchObject({ singlePilotSeMin: 0, multiPilotMin: 60 });
    const none = d();
    applyExplicitOperation(none, {});
    expect(none).toEqual(d());
  });
  it("reads a type with its variant (C525 M2) as its designator", () => {
    const [row] = legsToRows([{ date: "2017-01-19", dep: "LFPB", arr: "EDDB", totalMin: 97, aircraftType: "C525 M2" }], (c) => c, { function: "PIC", pilotFlying: true });
    expect(row!.input).toMatchObject({ aircraftTypeIcao: "C525", aircraftModel: "C525 M2" });
  });
});

describe("a flight imported again from its file", () => {
  it("gets the file's single-/multi-engine and multi-pilot split, unless it is signed", async () => {
    const { operationFill } = await import("../src");
    const base = { totalMin: 90, multiPilotMin: 0, singlePilotSeMin: 90, singlePilotMeMin: 0, isFstd: false, locked: false, signatureId: null, deletedAt: null } as never;
    const fromFile = { ...(base as object), multiPilotMin: 90, singlePilotSeMin: 0 } as never;
    expect(operationFill(fromFile, base)).toMatchObject({ multiPilotMin: 90, singlePilotSeMin: 0 });
    expect(operationFill(fromFile, { ...(base as object), signatureId: "s" } as never)).toBeNull();
    expect(operationFill(base, base)).toBeNull();
  });
});

// two facing pages of the 26-line layout, whose totals lines sit right under the last flight (names, registrations
// and remarks replaced)
describe("LogTen EASA PDF, 26 lines a page", () => {
  const pages = JSON.parse(readFileSync(new URL("./fixtures-logten-26.json", import.meta.url), "utf8"));
  const r = parseLogTenEasa(pages)!;
  it("keeps the page's totals out of its last flight", () => {
    expect(r.legs.length).toBe(26);
    const last = r.legs[r.legs.length - 1]!;
    expect(last.picMin).toBeLessThanOrEqual(last.totalMin!);
    expect(last.nightMin).toBeLessThanOrEqual(last.totalMin!);
    expect(r.checked.mismatches).toBe(0);
  });
});

describe("a logbook line with its time but no airport", () => {
  it("is kept, the airport written ZZZZ, to check", () => {
    const [timed, empty] = legsToRows(
      [
        { date: "2016-05-03", dep: "", arr: "", totalMin: 120, dualMin: 120, aircraftType: "C525" },
        { date: "2026-12-02", dep: "EGGP", arr: "", totalMin: 0 },
      ],
      (c) => (c === "EGGP" ? c : undefined),
      { function: "PIC", pilotFlying: false },
    );
    expect(timed!.errors).toEqual([]);
    expect(timed!.input).toMatchObject({ depIcao: "ZZZZ", arrIcao: "ZZZZ" });
    expect(timed!.warnings).toContain("airport");
    expect(empty!.errors).toContain("route");
  });
});
