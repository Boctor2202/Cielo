import { describe, expect, it } from "vitest";
import { typeHours, sumFlights, sumTypeHours, type Flight, type OpeningBalance } from "../src";

const fl = (o: Partial<Flight>) => ({ isFstd: false, totalMin: 60, aircraftTypeIcao: "A320", ...o }) as Flight;

describe("hours by aircraft type", () => {
  const flights = [
    fl({ picMin: 60, xcMin: 60, nightMin: 20, landingsDay: 1 }),
    fl({ totalMin: 90, copilotMin: 90, landingsNight: 1, aircraftTypeIcao: "a320" }),
    fl({ totalMin: 30, picusMin: 30 }),
    fl({ totalMin: 200, dualMin: 50, picMin: 150, aircraftTypeIcao: "C172" }),
    fl({ isFstd: true, totalMin: 0, fstdMin: 240 }),
    fl({ totalMin: 500, picMin: 500, deletedAt: "2026-01-01T00:00:00Z" }),
    fl({ totalMin: 45, picMin: 45, aircraftTypeIcao: undefined }),
  ];

  it("adds PIC, PICUS, SIC, dual and cross-country per type, without mixing PICUS into PIC", () => {
    const rows = typeHours(flights);
    expect(rows.map((r) => r.type)).toEqual(["C172", "A320", ""]);
    expect(rows[1]).toMatchObject({ flights: 3, totalMin: 180, picMin: 60, picusMin: 30, sicMin: 90, dualMin: 0, xcMin: 60, nightMin: 20, landings: 2, simMin: 240 });
    expect(rows[0]).toMatchObject({ flights: 1, totalMin: 200, picMin: 150, dualMin: 50, xcMin: 0 });
  });

  it("agrees with the logbook's own totals", () => {
    const t = sumTypeHours(typeHours(flights));
    const s = sumFlights(flights);
    expect([t.flights, t.totalMin, t.picMin, t.sicMin, t.dualMin, t.xcMin, t.simMin]).toEqual([s.flights, s.totalMin, s.picMin, s.copilotMin, s.dualMin, s.xcMin, s.fstdMin]);
  });

  it("puts paper totals on their type, and those without one on the last line", () => {
    const b = (o: Partial<OpeningBalance>) => ({ totalMin: 0, picMin: 0, copilotMin: 0, dualMin: 0, ...o }) as OpeningBalance;
    const rows = typeHours(flights, [b({ aircraftTypeIcao: "C172", totalMin: 1000, picMin: 800, dualMin: 200 }), b({ totalMin: 6000, picMin: 6000 })]);
    expect(rows[0]).toMatchObject({ type: "C172", totalMin: 1200, picMin: 950, dualMin: 250, carriedMin: 1000 });
    expect(rows.at(-1)).toMatchObject({ type: "", totalMin: 6045, carriedMin: 6000 });
  });

  it("is empty without flights", () => expect(typeHours([])).toEqual([]));
});
