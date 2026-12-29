import { describe, expect, it } from "vitest";
import { analyseTable, detailsFill, parseCsv, rowsToFlights, sumFlights, typeHours, type Flight } from "../src";

const read = (rows: string[][]) => {
  const a = analyseTable(parseCsv(rows.map((r) => r.join("\t")).join("\n")));
  return { a, rows: rowsToFlights(a.rows, a.mapping, { dateOrder: a.dateOrder }) };
};

describe("line flying under supervision", () => {
  it("is read from a LIFUS column and capped by nothing else", () => {
    const { rows } = read([
      ["Date", "From", "To", "Out", "In", "Total Time", "PIC", "LIFUS", "Aircraft ID"],
      ["2026-03-01", "LFPB", "EGLF", "08:00", "09:10", "1:10", "1:10", "1:10", "F-TEST"],
      ["2026-03-02", "EGLF", "LFPB", "08:00", "09:10", "1:10", "1:10", "", "F-TEST"],
    ]);
    expect(rows.map((r) => r.input?.lifusMin)).toEqual([70, undefined]);
    expect(rows[0]!.explicit.pic).toBe(70);
  });
  it("fills a flight already logged, and never replaces what is there", () => {
    const base = { id: "a", date: "2026-03-01", depIcao: "LFPB", arrIcao: "EGLF", totalMin: 70, picMin: 70, function: "PIC", registration: "F-TEST", isFstd: false, crew: [] } as unknown as Flight;
    expect(detailsFill({ ...base, lifusMin: 70 }, base, "now")).toEqual({ ...base, lifusMin: 70, updatedAt: "now" });
    expect(detailsFill({ ...base, lifusMin: 70 }, { ...base, lifusMin: 30 }, "now")).toBeNull();
  });
  it("adds up in the totals and by type, apart from PIC", () => {
    const fs = [70, 0, 50].map((m, i) => ({ id: String(i), date: "2026-03-01", aircraftTypeIcao: "C68A", totalMin: 70, picMin: 70, lifusMin: m || undefined }) as unknown as Flight);
    expect(sumFlights(fs).lifusMin).toBe(120);
    expect(typeHours(fs)[0]).toMatchObject({ picMin: 210, lifusMin: 120 });
  });
});

describe("LogTen's raw export, every field", () => {
  it("IFR and IMC each in their column, simulator time, instructor as PIC, no capacity mark read as a function", () => {
    const { a, rows } = read([
      ["flight_flightDate", "flight_from", "flight_to", "flight_selectedCrewPIC", "flight_selectedCrewSIC", "flight_selectedCrewInstructor", "flight_actualDepartureTime", "flight_actualArrivalTime", "flight_totalTime", "flight_pic", "flight_dualReceived", "flight_actualInstrument", "flight_ifr", "flight_simulator", "flight_picCapacity", "flight_sicCapacity", "flight_pilotFlyingCapacity", "aircraft_aircraftID", "aircraft_paxCapacity", "aircraftType_type"],
      ["2026-03-01", "LFPB", "EGLF", "Self", "Jane Sample", "", "08:00", "09:10", "1:10", "1:10", "", "0:20", "1:10", "", "1", "", "1", "F-TEST", "8", "C68A"],
      ["2026-03-02", "LFPB", "LFPB", "", "", "Paul Demo", "08:00", "09:00", "1:00", "", "1:00", "", "", "", "", "", "1", "F-TEST", "8", "C172"],
      ["2026-03-03", "EGLF", "EGLF", "", "", "", "10:00", "11:30", "1:30", "", "", "", "", "1:30", "", "", "", "FS999", "8", "C510"],
    ]);
    expect(a.app).toBe("LogTen");
    expect(a.mapping.function).toBe(-1);
    expect(rows[0]!.input).toMatchObject({ function: "PIC", ifrOverrideMin: 70, actualImcMin: 20, pilotFlying: true, isFstd: false });
    expect(rows[1]!.input).toMatchObject({ function: "DUAL", picName: "Paul Demo" });
    expect(rows[2]!.input).toMatchObject({ isFstd: true, fstdMin: 90, pilotFlying: false });
  });
});
