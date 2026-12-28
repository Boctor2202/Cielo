import { describe, expect, it } from "vitest";
import { logbookMonths, pfOrPm, type Flight } from "../src";

const fl = (o: Partial<Flight>) => ({ date: "2026-12-17", isFstd: false, totalMin: 60, fstdMin: 0, multiPilotMin: 60, pilotFlying: true, ...o }) as Flight;

describe("the logbook month by month", () => {
  const months = logbookMonths([
    fl({ date: "2026-12-27", nightMin: 41, totalMin: 155 }),
    fl({ totalMin: 125, pilotFlying: false }),
    fl({ totalMin: 125 }),
    fl({ date: "2026-12-02", isFstd: true, totalMin: 0, fstdMin: 240, multiPilotMin: 0 }),
    fl({ date: "2026-01-05", multiPilotMin: 0 }),
    fl({ date: "2025-12-31", totalMin: 90 }),
  ]);

  it("keeps the order of the list and adds up each month and each day", () => {
    expect(months.map((m) => m.key)).toEqual(["2026-12", "2026-01", "2025-12"]);
    expect(months[0]).toMatchObject({ loggedMin: 645, pf: 2, pm: 1 });
    expect(months[0]!.totals).toMatchObject({ flights: 3, totalMin: 405, nightMin: 41, fstdMin: 240 });
    expect(months[0]!.days["2026-12-17"]).toEqual({ rows: 2, minutes: 250 });
  });

  it("gives the twelve months ending with it, across the years, empty ones included", () => {
    expect(months[0]!.trend.map((x) => x.key)).toEqual(["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(months[0]!.trend.map((x) => x.minutes)).toEqual([60, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 645]);
    expect(months[1]!.trend.slice(-2)).toEqual([{ key: "2025-12", minutes: 90 }, { key: "2026-01", minutes: 60 }]);
  });

  it("says PF or PM on multi-pilot flights only", () => {
    expect([pfOrPm(fl({})), pfOrPm(fl({ pilotFlying: false })), pfOrPm(fl({ multiPilotMin: 0 })), pfOrPm(fl({ isFstd: true }))]).toEqual(["PF", "PM", null, null]);
  });
});
