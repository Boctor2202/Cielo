import { describe, expect, it } from "vitest";
import { detectMapping, parseCsv, rowsToFlights, type Flight } from "@cielo/core";
import { flightsToCsv } from "./tabular";

const zero = { singlePilotSeMin: 0, singlePilotMeMin: 0, picusMin: 0, dualMin: 0, instructorMin: 0, examinerMin: 0, ifrMin: 0, actualImcMin: 0, xcMin: 0, fstdMin: 0, hudTakeoffs: 0, hudLandings: 0, takeoffsNight: 0, landingsNight: 0 };
const flight = (id: string, date: string, dep: string, arr: string, out: string, inn: string, totalMin: number, extra: Partial<Flight> = {}) =>
  ({ id, date, depIcao: dep, arrIcao: arr, outUtc: `${date}T${out}:00.000Z`, inUtc: `${date}T${inn}:00.000Z`, offUtc: null, onUtc: null, aircraftTypeIcao: "A320", registration: "F-HGDN", multiPilotMin: totalMin, totalMin, function: "copilot", copilotMin: totalMin, picMin: 0, nightMin: 0, takeoffsDay: 1, landingsDay: 1, pilotFlying: true, isFstd: false, approaches: [], deletedAt: null, ...zero, ...extra }) as unknown as Flight;

describe("the archive of a reset logbook", () => {
  it("is read back by the import: same flights, same times", () => {
    const flights = [
      flight("a", "2026-11-02", "LFPG", "LFMN", "07:10", "08:45", 95, { nightMin: 20, flightNumber: "SKY452" }),
      flight("b", "2026-11-02", "LFMN", "LFPG", "09:40", "11:20", 100, { remarks: "Turbulence, \"moderate\"" }),
    ];
    const table = parseCsv(flightsToCsv(flights, { decimal: false }));
    const rows = rowsToFlights(table.slice(1), detectMapping(table[0]!, table.slice(1)), { dateOrder: "ymd" });
    expect(rows).toHaveLength(2);
    expect(rows.flatMap((r) => r.errors)).toEqual([]);
    expect(rows.map((r) => [r.input?.date, r.input?.depIcao, r.input?.arrIcao, r.explicit.total, r.input?.registration, r.input?.out, r.input?.in])).toEqual([
      ["2026-11-02", "LFPG", "LFMN", 95, "F-HGDN", "07:10", "08:45"],
      ["2026-11-02", "LFMN", "LFPG", 100, "F-HGDN", "09:40", "11:20"],
    ]);
    expect(rows[0]!.explicit.night).toBe(20);
    expect(rows[0]!.input?.flightNumber).toBe("SKY452");
    expect(rows[1]!.input?.remarks).toBe('Turbulence, "moderate"');
  });
});
