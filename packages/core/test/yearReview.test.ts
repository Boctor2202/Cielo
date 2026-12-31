import { describe, expect, it } from "vitest";
import { yearReview, yearReviewFragment } from "../src/yearReview";
import type { Flight } from "../src/types";

const P: Record<string, [number, number]> = { LFPB: [48.9623, 2.4365], EGLF: [51.2758, -0.7763], LFMN: [43.6584, 7.2159] };
const f = (date: string, dep: string, arr: string, totalMin: number, extra: Partial<Flight> = {}) =>
  ({ id: date + dep, date, depIcao: dep, arrIcao: arr, totalMin, nightMin: 0, landingsDay: 1, landingsNight: 0, aircraftTypeIcao: "C68A", ...extra }) as unknown as Flight;

describe("yearReview", () => {
  const flights = [
    f("2026-05-02", "LFPB", "EGLF", 60, { nightMin: 30 }),
    f("2026-05-02", "EGLF", "LFPB", 55),
    f("2026-11-20", "LFPB", "LFMN", 95, { landingsNight: 1, landingsDay: 0 }),
    f("2026-11-21", "LFMN", "LFMN", 0, { fstdMin: 120 }), // simulator: not counted
    f("2026-06-01", "LFPB", "LFMN", 90, { deletedAt: "2026-06-02T00:00:00Z" }), // deleted
    f("2025-12-31", "LFPB", "LFMN", 90), // other year
  ];
  const r = yearReview(flights, 2026, (c) => P[c], { locale: "fr-FR", name: "cyrille boctor", asOf: new Date("2026-12-24T12:00:00Z"), country: (c) => ({ LF: "FR", EG: "GB" })[c.slice(0, 2)] })!;
  it("counts the year's flown flights only", () => {
    expect(r.flights).toBe(3);
    expect(r.hours).toBe(4); // 210 min
    expect(r.night).toBe(1); // 30 min, rounded
    expect(r.landings).toBe(3);
    expect(r.airports).toBe(3);
    expect(r.months).toEqual([0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1, 0]);
    expect(r.fav).toBe("LFPB");
    expect(r.type).toBe("C68A");
  });
  it("names, dates and the longest leg", () => {
    expect(r.lang).toBe("fr");
    expect(r.name).toBe("Cyrille");
    expect(r.asOf).toBe("24 décembre");
    expect(r.longest?.slice(0, 3)).toEqual(["LFPB", "LFMN", 95]);
    expect(r.nm).toBeGreaterThan(700);
    expect(r.weeks).toBe(33.8);
  });
  it("countries, favourite route, biggest day", () => {
    expect(r.countries).toEqual(["FR", "GB"]);
    expect(r.route).toEqual(["EGLF", "LFPB", 2]);
    expect(r.busiest).toEqual(["2 mai", 2, 115]);
    expect(r.tails).toBe(0);
  });
  it("the network: each route once, in the order flown, with its airports and the month", () => {
    expect(r.legs).toEqual([["LFPB", "EGLF", 4], ["LFPB", "LFMN", 10]]);
    expect(Object.keys(r.pts).sort()).toEqual(["EGLF", "LFMN", "LFPB"]);
    expect(r.pts.LFPB).toEqual([48.96, 2.44]);
    expect(r.countriesIn).toEqual([4, 4]);
    expect(r.busiestLegs).toEqual([["LFPB", "EGLF"], ["EGLF", "LFPB"]]);
    expect(r.hoursBy[4]).toBe(1.9);
    expect(Math.abs(r.nmBy.reduce((x, y) => x + y, 0) - r.nm)).toBeLessThanOrEqual(2);
  });
  it("a very large network keeps its most flown routes, so the link stays short", () => {
    const many = Array.from({ length: 200 }, (_, i) => f("2026-03-01", "HUB", `A${i}`, 60)).concat(f("2026-04-01", "HUB", "A199", 60));
    const y = yearReview(many, 2026, (c) => [c === "HUB" ? 0 : Number(c.slice(1)) / 5, 10])!;
    expect(y.legs).toHaveLength(71); // 70 routes, and A199 (far) again in April
    expect(y.legs.some((l) => l[1] === "A199")).toBe(true);
    expect(yearReviewFragment(y).length).toBeLessThan(8000);
  });
  it("far routes flown once are kept, and come back in every month they were flown", () => {
    const near = Array.from({ length: 200 }, (_, i) => [f("2026-01-05", "HUB", `A${i}`, 60), f("2026-02-05", "HUB", `A${i}`, 60)]).flat();
    const y = yearReview([...near, f("2026-03-01", "HUB", "FAR", 400), f("2026-09-01", "FAR", "HUB", 400)], 2026, (c) => (c === "HUB" ? [45, 5] : c === "FAR" ? [40, -73] : [45 + Number(c.slice(1)) / 50, 5]))!;
    expect(y.legs.filter((l) => l.includes("FAR"))).toEqual([["HUB", "FAR", 2], ["FAR", "HUB", 8]]);
    expect(y.pts.FAR).toEqual([40, -73]);
    expect(y.legs.length).toBeLessThanOrEqual(71);
    expect(yearReviewFragment(y).length).toBeLessThan(8000);
  });
  it("a short hop to another continent counts as far", () => {
    const near = Array.from({ length: 100 }, (_, i) => [f("2026-01-05", "HUB", `A${i}`, 60), f("2026-02-05", "HUB", `A${i}`, 60)]).flat();
    const y = yearReview([...near, f("2026-06-01", "HUB", "AFR", 90)], 2026, (c) => (c === "AFR" ? [35, 5] : [45, c === "HUB" ? 5 : 5 + Number(c.slice(1)) / 50]), { timezone: (c) => (c === "AFR" ? "Africa/Algiers" : "Europe/Paris") })!;
    expect(y.legs).toContainEqual(["HUB", "AFR", 5]);
  });
  it("the crew is a number of people, never their names", () => {
    const withCrew = [
      f("2026-05-02", "LFPB", "EGLF", 60, { function: "PIC", registration: "F-ABCD", crew: [{ name: "Jane Sample", role: "SIC" }] }),
      f("2026-05-03", "EGLF", "LFPB", 60, { function: "PIC", registration: "FABCD", crew: [{ name: "SAMPLE Jane", role: "SIC" }, { name: "Paul Demo", role: "CREW" }] }),
    ];
    const y = yearReview(withCrew, 2026, (c) => P[c], { name: "Thomas Mercier" })!;
    expect(y.crew).toBe(2);
    expect(y.tails).toBe(1);
    expect(JSON.stringify(y)).not.toMatch(/sample|demo/i);
  });
  it("none without flights in the year", () => {
    expect(yearReview([flights[5]!], 2026, (c) => P[c])).toBeNull();
  });
  it("fragment is UTF-8 base64", () => {
    const s = yearReviewFragment(r);
    expect(JSON.parse(Buffer.from(s, "base64").toString("utf8")).asOf).toBe("24 décembre");
  });
});
