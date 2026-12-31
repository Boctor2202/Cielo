import { describe, expect, it } from "vitest";
import { logbookMonths, monthName, monthsFlown, type Flight } from "../src";

describe("logbook month filter", () => {
  const f = ["2025-12-31", "2026-08-02", "2026-01-15", "2025-08-20"].map((date) => ({ date }));
  it("offers the months flown, in calendar order, in one year or in all", () => {
    expect(monthsFlown(f)).toEqual(["01", "08", "12"]);
    expect(monthsFlown(f, "2025")).toEqual(["08", "12"]);
    expect(monthsFlown(f, "2024")).toEqual([]);
  });
  it("keeps the other months in the twelve-month chart when one month is shown", () => {
    const g = (date: string, totalMin: number) => ({ date, totalMin }) as Flight;
    const all = [g("2026-08-02", 60), g("2026-08-01", 30), g("2026-07-10", 45)];
    const [aug, ...rest] = logbookMonths(all.slice(0, 2), all);
    expect(rest).toEqual([]);
    expect(aug!.loggedMin).toBe(90);
    expect(aug!.trend.slice(-2)).toEqual([{ key: "2026-07", minutes: 45 }, { key: "2026-08", minutes: 90 }]);
  });
  it("names them in the pilot's language", () => {
    expect(["en", "fr", "de", "es"].map((l) => monthName("08", l))).toEqual(["August", "Août", "August", "Agosto"]);
    expect(monthName("01", "fr")).toBe("Janvier");
  });
});
