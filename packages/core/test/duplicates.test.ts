import { describe, expect, it } from "vitest";
import { findDuplicate, matchImported, rosterLeftovers } from "../src";

const f = (id: string, date: string, dep: string, arr: string, out: string | null, total: number, isFstd = false) =>
  ({ id, date, depIcao: dep, arrIcao: arr, outUtc: out ? `${date}T${out}:00.000Z` : null, offUtc: null, totalMin: total, isFstd, fstdMin: isFstd ? total : 0, deletedAt: null }) as never;

describe("flights already in the logbook", () => {
  const logbook = [f("a", "2021-08-03", "LFPN", "LFOX", "14:30", 61), f("b", "2021-08-04", "LFPN", "LFPN", null, 62), f("s", "2021-08-18", "FSTD", "FSTD", null, 75, true)];
  it("the same flight to the minute", () => {
    expect(findDuplicate(f("n", "2021-08-03", "LFPN", "LFOX", "14:30", 61), logbook)).toMatchObject({ kind: "exact" });
  });
  it("a time read a few minutes off is a probable duplicate; half an hour later is another flight", () => {
    expect(findDuplicate(f("n", "2021-08-03", "LFPN", "LFOX", "14:29", 58), logbook)).toMatchObject({ kind: "probable", flight: { id: "a" } });
    expect(findDuplicate(f("n", "2021-08-03", "LFPN", "LFOX", "15:00", 61), logbook)).toBeNull();
  });
  it("one of the two without times: same day, airports and total within 5 minutes", () => {
    expect(findDuplicate(f("n", "2021-08-04", "LFPN", "LFPN", "15:02", 64), logbook)).toMatchObject({ kind: "probable", flight: { id: "b" } });
    expect(findDuplicate(f("n", "2021-08-04", "LFPN", "LFPN", null, 62), logbook)).toMatchObject({ kind: "exact" });
    expect(findDuplicate(f("n", "2021-08-04", "LFPN", "LFOX", null, 62), logbook)).toBeNull();
  });
  it("simulator sessions on the same day with the same time", () => {
    expect(findDuplicate(f("n", "2021-08-18", "FSTD", "FSTD", null, 75, true), logbook)).toMatchObject({ kind: "exact" });
  });
});

describe("an import matched with the logbook", () => {
  it("keeps two look-alike circuits of the same file and matches the logbook one to one", () => {
    const rows = [f("r1", "2020-11-12", "LFPN", "LFPN", "12:03", 30), f("r2", "2020-11-12", "LFPN", "LFPN", "12:03", 30), f("r3", "2020-11-12", "LFPN", "LFPN", "12:08", 25)];
    // nothing in the logbook: every row of the file is a flight
    expect(matchImported(rows, [])).toEqual([null, null, null]);
    // the logbook has one of them: one row matched, the other two imported
    const m = matchImported(rows, [f("a", "2020-11-12", "LFPN", "LFPN", "12:03", 30)]);
    expect(m.filter(Boolean)).toHaveLength(1);
    expect(m[0]).toMatchObject({ kind: "exact", flight: { id: "a" } });
  });
});

describe("flights confirmed from the roster, against an airline statement", () => {
  const r = (id: string, date: string, dep: string, arr: string, flightNumber?: string, extra: object = {}) => ({ ...(f(id, date, dep, arr, "08:00", 120) as object), source: "roster", flightNumber, signatureId: null, locked: false, ...extra }) as never;
  const roster = [r("r1", "2026-11-03", "LFPG", "LEMD", "AF1000"), r("r2", "2026-11-05", "LFPG", "EGLL", "AF1080"), r("r3", "2026-11-07", "LFPG", "LIRF", "AF1404")];
  it("a diverted leg (same day, flight number and departure) is the roster leg", () => {
    const diverted = { ...(f("n", "2026-11-05", "LFPG", "EGKK", "08:20", 95) as object), flightNumber: "AF1080" } as never;
    expect(findDuplicate(diverted, roster)).toMatchObject({ kind: "probable", flight: { id: "r2" } });
    expect(findDuplicate({ ...(diverted as object), flightNumber: "AF 01080" } as never, roster)).toMatchObject({ flight: { id: "r2" } });
    expect(findDuplicate({ ...(diverted as object), flightNumber: "AF1081" } as never, roster)).toBeNull();
    expect(findDuplicate({ ...(diverted as object), depIcao: "LFPO", flightNumber: "AF1080" } as never, roster)).toBeNull();
  });
  it("roster legs the statement does not hold, in its period, are left over", () => {
    const logbook = [...roster, r("r4", "2026-11-20", "LFPG", "KJFK"), r("r5", "2026-11-04", "LFPG", "LFML", undefined, { signatureId: "s" }), { ...(f("m", "2026-11-04", "LFPG", "LFMN", "08:00", 90) as object), source: "manual" } as never];
    expect(rosterLeftovers(["2026-11-03", "2026-11-07"], ["r1", "r3"], logbook).map((x: { id: string }) => x.id)).toEqual(["r2"]);
    expect(rosterLeftovers([], [], logbook)).toEqual([]);
    expect(rosterLeftovers(["2026-11-03", "2026-11-07"], ["r1", "r3"], logbook, new Set(["r5"])).map((x: { id: string }) => x.id)).toEqual(["r5", "r2"]);
  });
});
