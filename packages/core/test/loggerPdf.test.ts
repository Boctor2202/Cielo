import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { detectMapping, legsToRows, parseCsv, parseLoggerPdf, prepareLogbookTable, rowsToFlights } from "../src";

// a sheet of the Logger app's "Pilot Logbook - EASA FCL.050" PDF: the real headings, invented lines and totals
const pages = JSON.parse(readFileSync(new URL("./fixtures-logger-easa.json", import.meta.url), "utf8"));

describe("Logger EASA FCL.050 PDF", () => {
  const r = parseLoggerPdf(pages)!;
  it("reads the flights and the simulator session of the facing pages, checked against the page totals", () => {
    expect(r.legs).toHaveLength(3);
    expect(r.checked).toEqual({ pages: 2, mismatches: 0 });
    expect(r.previous).toEqual({ totalMin: 6000, landingsDay: 300, landingsNight: 20 });
  });
  it("reads a line in full, its time split in pieces (\"01\", \":\", \"15\")", () => {
    const leg = r.legs.find((l) => l.dep === "LFPB")!;
    expect(leg).toMatchObject({ date: "2025-03-12", arr: "EGLL", out: "07:00", in: "08:15", totalMin: 75, ifrMin: 75, nightMin: 30, copilotMin: 75, multiPilotMin: 75, takeoffsDay: 1, landingsDay: 1, registration: "FXABC", aircraftType: "C68A", picName: "Jane Pilot", function: "SIC", remarks: "Line check" });
    expect(r.legs.find((l) => l.dep === "LFLY")).toMatchObject({ date: "2025-03-10", picMin: 60, singleEngineMin: 60, landingsNight: 1, function: "PIC", picName: "SELF" });
  });
  it("makes a simulator session of a line with only its date on the left page", () => {
    expect(r.legs.find((l) => l.date === "2025-03-11")).toMatchObject({ fstdMin: 240, fstdType: "FFS (C68A) XX-0001", totalMin: 0, remarks: "TR" });
    const rows = legsToRows(r.legs, (c) => c, { function: "SIC", pilotFlying: false });
    expect(rows.every((x) => !x.errors.length)).toBe(true);
  });
  it("is not taken for another logbook", () => {
    expect(parseLoggerPdf([[{ x: 10, y: 10, s: "PIC NAME" }]])).toBeNull();
  });
});

describe("Logger CSV backup", () => {
  // the backup's flights, then its aircraft, pilots and settings on lines of their own (no flightId)
  const csv = [
    "departureDate;flightId;aggregatedTime;entryType;flightNumber;departureTime;arrivalTime;takeOffTime;landingTime;departureAirportIcao;arrivalAirportIcao;numberOfDayTakeOffs;numberOfNightTakeOffs;numberOfDayLandings;numberOfNightLandings;pilotFlying;totalTime;flightTime;picTime;ifrTime;nightTime;dualTime;sicTime;multiCrewTime;crossCountryTime;sessionTotal;simTime;picusTime;remark;departureDelay;arrivalDelay;aircraftRegistration;aircraftType;picPilotName;userOpeningDayTakeoff",
    "24-11-2026;A1;01:09;Flight;XY214;1813;1922;1823;1912;EHAM;LFPB;0;1;0;1;false;01:09;00:49;;01:09;01:09;;01:09;01:09;;;;;;0;0;9HXYZ;C68A;Jane Pilot;",
    "25-07-2019;A2;01:15;Simulator;;;;;;;;0;0;0;0;true;;;;;;;;;;01:15;01:15;;QT;0;0;FR31/22;FNPT II (AL250);;",
    "14-06-2019;A3;01:00;Flight;;1013;1113;;;LFPN;LFPN;1;0;1;0;true;01:00;01:00;;;;01:00;;;;;;;;0;0;FHLEX;C172;John Instructor;",
    ";;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;12",
  ].join("\n");
  const t = prepareLogbookTable(parseCsv(csv));
  const rows = rowsToFlights(t.rows, detectMapping(t.header, t.rows), { dateOrder: "dmy" });
  it("keeps the flights only, with the block time and not the airborne time or the delays", () => {
    expect(t.app).toBe("Logger");
    expect(rows).toHaveLength(3);
    expect(rows.every((x) => !x.errors.length)).toBe(true);
    expect(rows[0]!.explicit).toMatchObject({ total: 69, night: 69, ifr: 69, copilot: 69, multiPilot: 69 });
    expect(rows[0]!.input).toMatchObject({ date: "2026-11-24", flightNumber: "XY214", depIcao: "EHAM", arrIcao: "LFPB", out: "18:13", off: "18:23", in: "19:22", takeoffsNight: 1, landingsNight: 1, picName: "Jane Pilot", function: "SIC" });
  });
  it("the landings marked say who was flying, whatever the file's own column says", () => {
    expect(rows[0]!.input!.pilotFlying).toBe(true);
    expect(rows[2]!.input!.pilotFlying).toBe(true);
  });
  it("makes a simulator session with its device and session time", () => {
    expect(rows[1]!.input).toMatchObject({ isFstd: true, fstdMin: 75, fstdType: "FNPT II (AL250) FR31/22", remarks: "QT" });
  });
});
