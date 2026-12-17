import { describe, expect, it } from "vitest";
import { deriveFlightTimes, landingsFill, legsToRows, sabLandings } from "../src";

describe("Air France SAB code", () => {
  it("reads takeoffs and landings from the middle letter", () => {
    expect(sabLandings("JHD")).toEqual({ takeoffs: 1, landings: 1, hud: true });
    expect(sabLandings("JBD")).toEqual({ takeoffs: 1, landings: 1, hud: false });
    expect(sabLandings("JTD")).toEqual({ takeoffs: 1, landings: 0, hud: false });
    expect(sabLandings("JLD")).toEqual({ takeoffs: 0, landings: 1, hud: false });
    expect(sabLandings("JGD")).toEqual({ takeoffs: 1, landings: 0, hud: true });
    expect(sabLandings("JKD")).toEqual({ takeoffs: 0, landings: 1, hud: true });
    expect(sabLandings("JND")).toEqual({ takeoffs: 0, landings: 0, hud: false });
    expect(sabLandings(undefined)).toBeNull();
  });
  it("logs a landing only for the leg the pilot landed", () => {
    const [row] = legsToRows([{ date: "2026-09-02", dep: "LFPG", arr: "EGCC", out: "10:00", in: "11:30", totalMin: 90, takeoffs: 0, landings: 1 }], (c) => c, { function: "SIC", pilotFlying: false, airline: true });
    const f = deriveFlightTimes(row!.input!, { airports: () => undefined });
    expect(f.takeoffsDay + f.takeoffsNight).toBe(0);
    expect(f.landingsDay + f.landingsNight).toBe(1);
  });
});

describe("EP5 read again over a logbook without landings", () => {
  const logged = { id: "a", takeoffsDay: 0, takeoffsNight: 0, landingsDay: 0, landingsNight: 0, pilotFlying: false, remarks: undefined, signatureId: null, locked: false } as never;
  const read = { takeoffsDay: 1, takeoffsNight: 0, landingsDay: 0, landingsNight: 1, hudTakeoffs: 1, hudLandings: 1 } as never;
  it("adds the takeoffs, landings and HUD counts to the logged flight", () => {
    expect(landingsFill(read, logged)).toMatchObject({ id: "a", takeoffsDay: 1, landingsNight: 1, pilotFlying: true, hudTakeoffs: 1, hudLandings: 1 });
  });
  it("adds the HUD counts to a flight imported with its landings and a HUD note", () => {
    const earlier = { ...(logged as object), takeoffsDay: 1, landingsNight: 1, pilotFlying: true, remarks: "HUD" } as never;
    expect(landingsFill(read, earlier)).toMatchObject({ hudTakeoffs: 1, hudLandings: 1, remarks: undefined, takeoffsDay: 1 });
  });
  it("leaves a signed flight or one that already has landings", () => {
    expect(landingsFill(read, { ...(logged as object), signatureId: "s" } as never)).toBeNull();
    expect(landingsFill(read, { ...(logged as object), landingsDay: 1, hudLandings: 1 } as never)).toBeNull();
  });
});

describe("HUD recency", () => {
  it("needs 3 HUD takeoffs and 3 HUD landings in 90 days, only for a pilot who flies with the HUD", async () => {
    const { computeRecency, computeCurrency } = await import("../src");
    const f = (date: string, hud: number) => ({ id: date, date, takeoffsDay: 1, takeoffsNight: 0, landingsDay: 1, landingsNight: 0, hudTakeoffs: hud, hudLandings: hud, aircraftTypeIcao: "A320", isFstd: false, approaches: [] }) as never;
    expect(computeRecency([f("2026-11-01", 0)], "2026-11-24").hud).toBeUndefined();
    const r = computeRecency([f("2026-11-01", 1), f("2026-10-01", 1), f("2026-09-10", 1)], "2026-11-24");
    expect(r.hud).toMatchObject({ valid: true, takeoffs: 3, landings: 3, validUntil: "2026-12-08" });
    expect(computeRecency([f("2026-11-01", 1), f("2026-10-01", 1)], "2026-11-24").hud).toMatchObject({ valid: false });
    expect(computeCurrency([f("2026-11-01", 1)], "2026-11-24", { framework: "EASA" }).some((i) => i.kind === "hud")).toBe(true);
  });
  it("reads the HUD counts from the SAB code", () => {
    const [row] = legsToRows([{ date: "2026-09-02", dep: "LFPG", arr: "EGCC", out: "10:00", in: "11:30", totalMin: 90, takeoffs: 0, landings: 1, hudTakeoffs: 0, hudLandings: 1 }], (c) => c, { function: "SIC", pilotFlying: false, airline: true });
    expect([row!.input!.hudTakeoffs, row!.input!.hudLandings]).toEqual([undefined, 1]);
  });
});

describe("Air France aircraft codes and flights confirmed from the roster", () => {
  it("reads the A220-300 from the EP5 and from the crew calendar", async () => {
    const { airFranceType, icalToRosterEvent, parseIcal } = await import("../src");
    expect(airFranceType("U-23")).toBe("BCS3");
    expect(airFranceType("223")).toBe("BCS3");
    expect(airFranceType("999")).toBeUndefined();
    const [ev] = parseIcal("BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:x\nSUMMARY:AF1747 (AGP-CDG) 223\nDTSTART:20261120T1200Z\nDTEND:20261120T1440Z\nEND:VEVENT\nEND:VCALENDAR");
    expect(icalToRosterEvent(ev!, "p", (c) => ({ AGP: "LEMG", CDG: "LFPG" })[c]).aircraftTypeIcao).toBe("BCS3");
  });
  it("replaces a roster flight by the statement's flight, same id", async () => {
    const { findDuplicate } = await import("../src");
    const planned = { id: "r", date: "2026-11-20", depIcao: "LEMG", arrIcao: "LFPG", outUtc: "2026-11-20T12:00:00.000Z", totalMin: 160, source: "roster", isFstd: false, takeoffsDay: 1, takeoffsNight: 0, landingsDay: 1, landingsNight: 0, pilotFlying: true, createdAt: "c", rosterEventId: "e", signatureId: null, locked: false } as never;
    const actual = { id: "n", date: "2026-11-20", depIcao: "LEMG", arrIcao: "LFPG", outUtc: "2026-11-20T12:40:00.000Z", totalMin: 151, isFstd: false, registration: "F-HZUA", aircraftTypeIcao: "BCS3", takeoffsDay: 0, takeoffsNight: 0, landingsDay: 0, landingsNight: 0, pilotFlying: false, hudTakeoffs: 0, hudLandings: 0 } as never;
    expect(findDuplicate(actual, [planned])?.flight.id).toBe("r");
    expect(landingsFill(actual, planned, "now", true)).toMatchObject({ id: "r", createdAt: "c", rosterEventId: "e", registration: "F-HZUA", aircraftTypeIcao: "BCS3", totalMin: 151, pilotFlying: false, landingsDay: 0 });
    // signed: left alone, unless the only signature is the pilot's own (automatic signature)
    expect(landingsFill(actual, { ...(planned as object), signatureId: "s", locked: true } as never, "now", true)).toBeNull();
    expect(landingsFill(actual, { ...(planned as object), signatureId: "s", locked: true } as never, "now", true, true)).toMatchObject({ id: "r", registration: "F-HZUA", signatureId: null, locked: false });
  });
});

describe("HUD widget on the Overview", () => {
  it("is offered to a pilot flying with a HUD, and stays off once taken off", async () => {
    const { dashboardWidgets, dashboardValue, isHudPilot, hudSummary } = await import("../src");
    const f = { id: "a", date: "2026-11-01", hudTakeoffs: 1, hudLandings: 1, isFstd: false } as never;
    expect(isHudPilot([f])).toBe(true);
    expect(isHudPilot([{ id: "b", date: "2026-11-01", operator: "Air France" } as never])).toBe(true);
    expect(isHudPilot([{ id: "c", date: "2026-11-01" } as never])).toBe(false);
    const shown = dashboardWidgets(undefined, { hud: true });
    expect(shown[1]).toEqual({ id: "hud", size: "l" });
    const saved = dashboardValue(shown.filter((w) => w.id !== "hud"), { dashboard: dashboardValue(shown) });
    expect(saved.dropped).toEqual(["hud"]);
    expect(dashboardWidgets({ dashboard: saved }, { hud: true }).some((w) => w.id === "hud")).toBe(false);
    expect(hudSummary([f], "2026-11-24")).toEqual({ takeoffs: 1, landings: 1, takeoffs90: 1, landings90: 1 });
  });
});

describe("EP5 before August 2025", () => {
  it("reads its column order, decimal commas and day / night split", async () => {
    const { parseAirFranceEp5, ep5Legs } = await import("../src");
    const row = (y: number, cells: string[]) => cells.map((s, i) => ({ x: 40 + i * 30, y, s }));
    const page = [
      ...row(800, ["CARNET DE VOL - EP 5", "MOIS :", "JANVIER", "2025"]),
      ...row(780, ["OFFICIER", "PILOTE"]),
      ...row(500, ["83,73", "U-223", "HZUM", "0", "CDG", "04", "11,73", "HEL", "04", "14,68", "JND", "2,95", "2,28", "0,67"]),
      ...row(480, ["0,85", "U-223", "HPNI", "0", "AMS", "29", "12,95", "CDG", "29", "14,00", "JPD", "1,05", "1,05", "0,00"]),
    ];
    const r = parseAirFranceEp5([page])!;
    expect(r.role).toBe("OPL");
    const legs = ep5Legs(r);
    expect(legs[0]).toMatchObject({ date: "2025-01-04", dep: "CDG", arr: "HEL", out: "11:44", in: "14:41", totalMin: 177, nightMin: 40, registration: "F-HZUM", aircraftType: "BCS3", takeoffs: 0, landings: 0 });
    // P: takeoff and landing as PICUS
    expect(legs[1]).toMatchObject({ takeoffs: 1, landings: 1, function: "PICUS", hudLandings: 0 });
  });
});

describe("the function of imported flights", () => {
  it("follows the statement's role, and the pilot's default when it says nothing or agrees", async () => {
    const { functionForRole } = await import("../src");
    expect(functionForRole(undefined, "SIC")).toBe("SIC");
    expect(functionForRole(null, "PIC")).toBe("PIC");
    expect(functionForRole(undefined, undefined)).toBe("PIC");
    expect(functionForRole("CDB", "SIC")).toBe("PIC");
    expect(functionForRole("CDB", "FI")).toBe("FI");
    expect(functionForRole("OPL", "PIC")).toBe("SIC");
    expect(functionForRole("OPL", "PICUS")).toBe("PICUS");
  });
});

describe("any airline's statement, read by Claude", () => {
  it("logs one takeoff and landing for the pilot flying, none for the pilot monitoring", () => {
    const base = { date: "2026-09-02", dep: "LFPG", arr: "EGCC", out: "10:00", in: "11:30", totalMin: 90 };
    const [pf, pm, none] = legsToRows([{ ...base, pilotFlying: true }, { ...base, pilotFlying: false }, base], (c) => c, { function: "SIC", pilotFlying: false, airline: true });
    expect(pf!.input).toMatchObject({ pilotFlying: true, autoLandings: true, takeoffs: 1, landings: 1, ifr: true, operation: "multi_pilot" });
    expect(pm!.input).toMatchObject({ pilotFlying: false, autoLandings: true, takeoffs: 0, landings: 0 });
    expect(none!.input).toMatchObject({ pilotFlying: false, autoLandings: false });
    // counts written on the statement win over PF / PM
    const [counted] = legsToRows([{ ...base, pilotFlying: true, takeoffs: 0, landings: 1 }], (c) => c, { function: "SIC", pilotFlying: false, airline: true });
    expect(counted!.input).toMatchObject({ takeoffs: 0, landings: 1 });
  });
  it("replaces a roster flight with the flown times, keeping its landings when the statement has none", () => {
    const planned = { id: "r", date: "2026-11-20", depIcao: "EDDF", arrIcao: "LFPG", totalMin: 70, source: "roster", isFstd: false, takeoffsDay: 1, takeoffsNight: 0, landingsDay: 1, landingsNight: 0, pilotFlying: true, createdAt: "c", rosterEventId: "e", signatureId: null, locked: false } as never;
    const actual = { id: "n", date: "2026-11-20", depIcao: "EDDF", arrIcao: "LFPG", totalMin: 78, isFstd: false, registration: "D-AIZA", takeoffsDay: 0, takeoffsNight: 0, landingsDay: 0, landingsNight: 0, pilotFlying: false } as never;
    expect(landingsFill(actual, planned, "now", false, false, true)).toMatchObject({ id: "r", rosterEventId: "e", registration: "D-AIZA", totalMin: 78, takeoffsDay: 1, landingsDay: 1, pilotFlying: true });
    // with PF / PM on the statement, its counts win
    expect(landingsFill(actual, planned, "now", true, false, true)).toMatchObject({ id: "r", landingsDay: 0, pilotFlying: false });
    // self-signed: replaced too; signed by someone else: left alone
    expect(landingsFill(actual, { ...(planned as object), signatureId: "s", locked: true } as never, "now", false, true, true)).toMatchObject({ id: "r", signatureId: null, locked: false });
    expect(landingsFill(actual, { ...(planned as object), signatureId: "s", locked: true } as never, "now", false, false, true)).toBeNull();
    // a flight logged by hand is not replaced: only the aircraft it lacks is added
    expect(landingsFill(actual, { ...(planned as object), source: "manual" } as never, "now", false, false, true)).toMatchObject({ id: "r", totalMin: 70, registration: "D-AIZA" });
  });
});
