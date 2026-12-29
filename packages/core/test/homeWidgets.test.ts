import { describe, expect, it } from "vitest";
import { dutiesAhead, widgetDayPlace, widgetDues, widgetDutyName, widgetFtlDuties, widgetMoments, widgetMonths, widgetWeek } from "../src/homeWidgets";
import type { DutyPeriod, Flight, RosterEvent } from "../src";

const now = Date.parse("2026-12-28T10:00:00Z");
const at = (iso: string) => Date.parse(iso);

describe("home screen widgets", () => {
  it("change at each midnight and at each duty, for two weeks", () => {
    const m = widgetMoments(now, [at("2026-12-29T05:00:00Z"), at("2026-12-27T05:00:00Z"), at("2027-02-01T05:00:00Z")]);
    expect(m[0]).toBe(now);
    expect(m.slice(1, 4).map((x) => new Date(x).toISOString())).toEqual(["2026-12-29T00:00:00.000Z", "2026-12-29T05:00:00.000Z", "2026-12-30T00:00:00.000Z"]);
    expect(m).toHaveLength(16);
  });
  it("stay within the number of entries", () => {
    expect(widgetMoments(now, Array.from({ length: 200 }, (_, i) => now + (i + 1) * 60_000))).toHaveLength(60);
  });
  it("move on to the next duty once one has begun", () => {
    const d = [{ at: at("2026-12-30T05:00:00Z"), label: "b" }, { at: at("2026-12-29T05:00:00Z"), label: "a" }];
    expect(dutiesAhead(d, now).map((x) => x.label)).toEqual(["a", "b"]);
    expect(dutiesAhead(d, at("2026-12-29T05:00:00Z")).map((x) => x.label)).toEqual(["b"]);
  });
  it("name a duty by its kind when its title is a bare roster code", () => {
    for (const t of ["ON", "3ON", "SBY", "", undefined]) expect(widgetDutyName(t, "Standby")).toBe("Standby");
    for (const t of ["SIMU LOE", "CRM", "Réserve"]) expect(widgetDutyName(t, "x")).toBe(t);
  });
  it("count the days left as they go by", () => {
    const items = [{ label: "Medical", until: "2027-01-02" }, { label: "Old", until: "2026-10-01" }, { label: "IR", until: "2027-06-30" }];
    expect(widgetDues(items, now)).toEqual([{ label: "Medical", days: 5, level: "soon" }, { label: "IR", days: 184, level: "ok" }]);
    expect(widgetDues(items, at("2027-01-03T00:00:00Z"))[0]).toEqual({ label: "Medical", days: -1, level: "late" });
  });
  it("show the week day by day: flights in order, standby, days off over several days, nothing", () => {
    const ev = (kind: string, startUtc: string, endUtc: string, x: Partial<RosterEvent> = {}) => ({ kind, startUtc, endUtc, ...x }) as RosterEvent;
    const w = widgetWeek(
      [
        ev("FLIGHT", "2026-12-28T12:00:00Z", "2026-12-28T13:30:00Z", { depIcao: "LFMN", arrIcao: "LFPO" }),
        ev("FLIGHT", "2026-12-28T09:00:00Z", "2026-12-28T10:30:00Z", { depIcao: "LFPO", arrIcao: "LFMN", reportUtc: "2026-12-28T08:00:00Z" }),
        ev("STANDBY", "2026-12-29T05:00:00Z", "2026-12-29T13:00:00Z", { title: "SBY" }),
        ev("OFF", "2026-12-30T00:00:00Z", "2027-01-01T00:00:00Z"),
        ev("FLIGHT", "2027-01-01T09:00:00Z", "2027-01-01T10:00:00Z", { depIcao: "LFPO", arrIcao: "LFMN", deletedAt: "2026-12-01T00:00:00Z" }),
      ],
      now,
    );
    expect(w.map((d) => d.kind)).toEqual(["FLIGHT", "STANDBY", "OFF", "OFF", "NONE", "NONE", "NONE"]);
    expect(w[0]).toMatchObject({ route: ["LFPO", "LFMN", "LFPO"], start: at("2026-12-28T08:00:00Z") });
    expect(w[2]!.start).toBeUndefined();
  });
  it("sum up a day of flying by where it leads", () => {
    expect(widgetDayPlace(["LFPO", "LFMN", "LFPO"])).toBe("LFMN");
    expect(widgetDayPlace(["LFPO", "LFMN", "LFPO", "LEMD"])).toBe("LEMD");
    expect(widgetDayPlace(["LFPO"])).toBe("LFPO");
    expect(widgetDayPlace([])).toBeUndefined();
  });
  it("add up twelve months, simulators and deleted flights left out", () => {
    const f = (date: string, totalMin: number, x: Partial<Flight> = {}) => ({ date, totalMin, ...x }) as Flight;
    const m = widgetMonths([f("2026-12-01", 60), f("2026-12-20", 30), f("2026-01-31", 45), f("2025-12-31", 500), f("2026-12-02", 99, { isFstd: true }), f("2026-12-03", 99, { deletedAt: "x" })], "2026-12-28");
    expect(m).toHaveLength(12);
    expect(m[0]).toEqual({ month: "2026-01", min: 45 });
    expect(m[11]).toEqual({ month: "2026-12", min: 90 });
  });
  it("count for the limits the rostered duties ended since the last logged one, once each", () => {
    const d = (id: string, reportUtc: string, releaseUtc: string) => ({ id, reportUtc, releaseUtc }) as DutyPeriod;
    const logged = [d("l", "2026-12-27T05:00:00Z", "2026-12-27T12:00:00Z")];
    const roster = [d("same", "2026-12-27T05:00:00Z", "2026-12-27T12:00:00Z"), d("a", "2026-12-29T05:00:00Z", "2026-12-29T12:00:00Z"), d("b", "2026-12-31T05:00:00Z", "2026-12-31T12:00:00Z")];
    expect(widgetFtlDuties(logged, roster, at("2026-12-30T00:00:00Z")).map((x) => x.id)).toEqual(["l", "a"]);
  });
});
