import { describe, expect, it } from "vitest";
import { deriveFlightTimes, detectMapping, parseCsv, prepareLogbookTable, rowsToFlights, type Airport } from "../src";

const airports: Record<string, Partial<Airport>> = { LFPO: { icao: "LFPO", lat: 48.72, lon: 2.38 }, LFMN: { icao: "LFMN", lat: 43.66, lon: 7.21 } };
const read = (header: string, lines: string[]) => {
  const t = prepareLogbookTable(parseCsv([header, ...lines].join("\n")));
  return rowsToFlights(t.rows, detectMapping(t.header, t.rows), { dateOrder: "ymd" }).map((r) => {
    const d = deriveFlightTimes(r.input!, { airports: (c) => airports[c] as Airport | undefined });
    return [d.takeoffsDay, d.takeoffsNight, d.landingsDay, d.landingsNight];
  });
};
const H = "Date,From,To,Off Block,On Block,Aircraft Type,Registration";
const leg = (day: number, out: string, inn: string) => `2026-12-${String(day).padStart(2, "0")},LFPO,LFMN,${out},${inn},A320,F-HGDN`;

describe("a landing means there was a takeoff", () => {
  it("no takeoff column: one takeoff per landing, by day or night as computed, none without a landing", () => {
    expect(read(`${H},Landings Day,Landings Night`, [`${leg(1, "10:00", "11:30")},1,0`, `${leg(2, "10:00", "11:30")},0,0`, `${leg(3, "20:00", "21:30")},0,1`, `${leg(4, "15:00", "17:30")},0,1`]))
      .toEqual([[1, 0, 1, 0], [0, 0, 0, 0], [0, 1, 0, 1], [1, 0, 0, 1]]);
  });
  it("the night time written in the document does not turn a night takeoff into a day one", () => {
    expect(read(`${H},Night Time,Landings Day,Landings Night`, [`${leg(1, "05:30", "07:30")},0:45,1,0`, `${leg(2, "20:00", "21:30")},1:30,0,1`, `${leg(3, "15:00", "17:30")},0:50,0,1`]))
      .toEqual([[0, 1, 1, 0], [0, 1, 0, 1], [1, 0, 0, 1]]);
  });
  it("a document that records takeoffs keeps its blanks as zeros", () => {
    expect(read(`${H},Takeoffs Day,Takeoffs Night,Landings Day,Landings Night`, [`${leg(1, "10:00", "11:30")},1,,,`, `${leg(2, "10:00", "11:30")},,,1,`]))
      .toEqual([[1, 0, 0, 0], [0, 0, 1, 0]]);
  });
  it("a takeoff column left at zero beside many landings was never filled", () => {
    const rows = Array.from({ length: 6 }, (_, i) => `${leg(i + 1, "10:00", "11:30")},0,0,1,0`);
    expect(read(`${H},Takeoffs Day,Takeoffs Night,Landings Day,Landings Night`, rows).every((r) => r[0] === 1)).toBe(true);
    expect(read(`${H},Takeoffs Day,Takeoffs Night,Landings Day,Landings Night`, rows.slice(0, 1))).toEqual([[0, 0, 1, 0]]);
  });
});
