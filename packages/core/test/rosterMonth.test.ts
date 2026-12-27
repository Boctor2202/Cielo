import { describe, expect, it } from "vitest";
import { rosterDayKey, rosterDayMain, rosterMonthDays, rosterMonthSummary, shiftMonth } from "../src";

const ev = (kind: string, startUtc: string, endUtc: string, extra: Record<string, unknown> = {}) => ({ kind, startUtc, endUtc, deletedAt: null, tentative: false, arrIcao: null, ...extra }) as never;

describe("roster by month", () => {
  it("lays out a month from the Monday before the 1st", () => {
    const d = rosterMonthDays("2026-12");
    expect(d).toHaveLength(42);
    expect(d[0]).toBe("2026-11-30");
    expect(d[1]).toBe("2026-12-01");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
  it("puts a whole-day standby on the day it covers", () => {
    expect(rosterDayKey({ startUtc: "2026-12-05T23:00:00Z", endUtc: "2026-12-06T22:59:00Z" })).toBe("2026-12-06");
    expect(rosterDayKey({ startUtc: "2026-12-05T06:00:00Z", endUtc: "2026-12-05T09:00:00Z" })).toBe("2026-12-05");
  });
  it("sums the month", () => {
    const s = rosterMonthSummary(
      [
        ev("FLIGHT", "2026-12-03T06:10:00Z", "2026-12-03T08:45:00Z"),
        ev("FLIGHT", "2026-12-03T10:40:00Z", "2026-12-03T13:00:00Z"),
        ev("FLIGHT", "2026-12-04T10:40:00Z", "2026-12-04T13:00:00Z", { tentative: true }),
        ev("FLIGHT", "2026-11-30T10:00:00Z", "2026-11-30T11:00:00Z"),
        ev("STANDBY", "2026-12-05T23:00:00Z", "2026-12-06T22:59:00Z"),
        ev("OFF", "2026-12-08T23:00:00Z", "2026-12-09T22:59:00Z"),
        ev("OFF", "2026-12-09T23:00:00Z", "2026-12-10T22:59:00Z"),
        ev("LEAVE", "2026-12-30T00:00:00Z", "2027-01-03T00:00:00Z"),
        ev("SIM", "2026-12-15T08:00:00Z", "2026-12-15T12:00:00Z"),
      ],
      "2026-12",
    );
    // the 2 days marked off; the days with nothing on them are not counted
    expect(s).toEqual({ flights: 2, blockMinutes: 155 + 140, offDays: 2, standbys: 1, sims: 1, leaveDays: 2 });
  });
  it("names a day by its main duty and last arrival", () => {
    expect(rosterDayMain([ev("STANDBY", "a", "b"), ev("FLIGHT", "a", "b", { arrIcao: "LPPT" }), ev("FLIGHT", "a", "b", { arrIcao: "LFPG" })])).toEqual({ kind: "FLIGHT", arrIcao: "LFPG" });
    expect(rosterDayMain([ev("OFF", "a", "b")])).toEqual({ kind: "OFF", arrIcao: null });
    expect(rosterDayMain([])).toBeNull();
  });
});

describe("blocks of several days", () => {
  it("shows leave from the 31st to the 8th on each of its days, in the next month too", async () => {
    const { rosterByDay, rosterEventDays } = await import("../src");
    const leave = { startUtc: "2026-12-31T00:00:00Z", endUtc: "2027-01-08T00:00:00Z", deletedAt: null };
    expect(rosterEventDays(leave)).toEqual(["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"]);
    expect(rosterByDay([leave]).get("2027-01-05")).toHaveLength(1);
    expect(rosterEventDays({ startUtc: "2026-12-05T23:00:00Z", endUtc: "2026-12-06T22:59:00Z" })).toEqual(["2026-12-06"]);
  });
});

describe("days with nothing on them", () => {
  it("are never days off: only a day marked OFF is one", async () => {
    const { rosterByDay, rosterCoverage, emptyRosterDay, rosterMonthSummary } = await import("../src");
    const flight = (d: string) => ({ kind: "FLIGHT", startUtc: `${d}T08:00:00Z`, endUtc: `${d}T10:00:00Z`, deletedAt: null, tentative: false, arrIcao: "LFPB" }) as never;
    const evs = [flight("2026-12-01"), flight("2026-12-05")];
    const by = rosterByDay(evs);
    const cover = rosterCoverage(evs);
    expect(["2026-12-02", "2026-12-03", "2026-12-04"].every((d) => emptyRosterDay(d, by, cover))).toBe(true);
    expect(emptyRosterDay("2026-12-01", by, cover)).toBe(false);
    // a month with nothing published (or only leave) implies nothing
    expect(emptyRosterDay("2027-01-10", by, cover)).toBe(false);
    const leaveOnly = [...evs, { kind: "LEAVE", startUtc: "2027-01-01T00:00:00Z", endUtc: "2027-01-08T00:00:00Z", deletedAt: null, tentative: false, arrIcao: null } as never];
    expect(rosterMonthSummary(leaveOnly, "2027-01").offDays).toBe(0);
    expect(rosterMonthSummary(evs, "2026-12").offDays).toBe(0);
    const more = [...evs, { kind: "OFF", startUtc: "2026-12-03T00:00:00Z", endUtc: "2026-12-03T23:59:00Z", deletedAt: null, tentative: false, arrIcao: null } as never];
    expect(rosterMonthSummary(more, "2026-12").offDays).toBe(1);
  });
});
