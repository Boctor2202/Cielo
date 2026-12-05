import { describe, expect, it } from "vitest";
import { analyseFtl, DEFAULT_FTL_SETTINGS, type DutyPeriod } from "./ftl";

/** The cumulative sums, the slow way (every duty read for every window), to check the fast one against. */
function brute(duties: DutyPeriod[], nowIso: string) {
  const sum = (days: number, clip: boolean, pick: (d: DutyPeriod) => number) => {
    const end = Date.parse(nowIso);
    const start = end - days * 86_400_000;
    let s = 0;
    for (const d of duties) {
      const ds = Date.parse(d.reportUtc);
      const de = Date.parse(d.releaseUtc);
      if (de <= start || ds >= end) continue;
      if (clip) s += Math.round((Math.min(de, end) - Math.max(ds, start)) / 60000);
      else if (ds >= start) s += pick(d);
    }
    return s;
  };
  const duty = (d: DutyPeriod) => Math.round((Date.parse(d.releaseUtc) - Date.parse(d.reportUtc)) / 60000);
  const y = nowIso.slice(0, 4);
  return {
    duty7d: sum(7, true, duty),
    duty14d: sum(14, true, duty),
    duty28d: sum(28, true, duty),
    flight28d: sum(28, false, (d) => d.flightMin),
    flightYear: duties.filter((d) => d.reportUtc.slice(0, 4) === y && d.reportUtc <= nowIso).reduce((s, d) => s + d.flightMin, 0),
    flight12m: sum(365, false, (d) => d.flightMin),
  };
}

function duties(n: number): DutyPeriod[] {
  let seed = 7;
  const r = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296), seed / 4294967296);
  let t = Date.parse("2014-01-01T05:00:00Z");
  return Array.from({ length: n }, (_, i) => {
    t += (12 + r() * 60) * 3_600_000;
    const len = (3 + r() * 11) * 3_600_000;
    const report = new Date(t).toISOString();
    const release = new Date(t + len).toISOString();
    return { id: `d${i}`, kind: "FDP", reportUtc: report, fdpEndUtc: release, releaseUtc: release, flightMin: Math.round((len / 60000) * 0.7), sectors: 2, reportKnown: true, releaseKnown: true } as DutyPeriod;
  });
}

describe("FTL on a long logbook", () => {
  it("gives the same cumulative sums as reading every duty, and stays fast", () => {
    const list = duties(5000);
    const now = list[list.length - 40]!.releaseUtc;
    const t0 = performance.now();
    const report = analyseFtl(list, now, { ...DEFAULT_FTL_SETTINGS, homeBaseIcao: "LFPG" });
    const ms = performance.now() - t0;
    expect(report.cumulative).toEqual(brute(list, now));
    expect(ms).toBeLessThan(3000);
  });
});
