import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyseTable, applyImportChoices, detectDelimiter, editImportedRow, findDuplicate, legsToRows, normalizeRegistration, parseCsv, parseDuration, parseFlexibleDate, rowsToFlights, sheetCellText } from "../src";

/**
 * Real-world logbook files, read end to end as the apps read them: delimiter, header row, column mapping, date
 * order, then every row turned into a flight. Each file must import all its flights with the right values.
 */
const read = (name: string) => {
  const text = readFileSync(new URL(`./fixtures/import/${name}`, import.meta.url), "utf8").replace(/^﻿/, "");
  const a = analyseTable(parseCsv(text));
  const rows = rowsToFlights(a.rows, a.mapping, { dateOrder: a.dateOrder });
  return { a, rows, ok: rows.filter((r) => !r.errors.length) };
};

describe("logbook files", () => {
  it("French EASA spreadsheet with semicolons", () => {
    const { rows, ok } = read("easa-fr-semicolon.csv");
    expect(ok).toHaveLength(3);
    expect(rows[2]!.input).toMatchObject({ date: "2024-03-16", depIcao: "LFPG", arrIcao: "EGLL", out: "21:40", in: "22:55", function: "SIC", landingsNight: 1 });
    expect(rows[2]!.explicit).toMatchObject({ total: 75, night: 75, ifr: 75, copilot: 75 });
  });

  it("spreadsheet export with times in seconds and dates with a time", () => {
    const { rows, ok } = read("excel-seconds.csv");
    expect(ok).toHaveLength(2);
    expect(rows[0]!.input).toMatchObject({ date: "2024-03-15", out: "06:10", in: "07:45" });
    expect(rows[0]!.explicit.total).toBe(95);
  });

  it("US logbook: month/day/year and decimal hours", () => {
    const { a, rows, ok } = read("us-decimal.csv");
    expect(a.dateOrder).toBe("mdy");
    expect(ok).toHaveLength(3);
    expect(rows[1]!.input).toMatchObject({ date: "2024-03-16", depIcao: "KSQL", arrIcao: "KHAF", landingsNight: 1 });
    expect(rows[1]!.explicit).toMatchObject({ total: 108, night: 30, pic: 108 });
  });

  it("dates with month names", () => {
    const { rows, ok } = read("month-names.csv");
    expect(ok).toHaveLength(3);
    expect(rows.map((r) => r.input!.date)).toEqual(["2024-03-15", "2024-03-16", "2024-04-02"]);
  });

  it("IATA codes and a flight past midnight", () => {
    const { rows, ok } = read("iata-overnight.csv");
    expect(ok).toHaveLength(2);
    expect(rows[1]!.input).toMatchObject({ depIcao: "JFK", arrIcao: "CDG", out: "22:40", in: "07:10", function: "SIC", flightNumber: "AF011" });
    expect(rows[1]!.explicit.total).toBe(510);
  });

  it("title lines above the table, with any delimiter", () => {
    expect(read("title-lines.csv").ok).toHaveLength(2);
    const { rows, ok } = read("title-semicolon.csv");
    expect(ok).toHaveLength(2);
    expect(rows[0]!.input!.remarks).toBe("Vent fort, approche ILS 04");
  });

  it("two-row header as in the EASA paper logbook", () => {
    const { rows, ok } = read("two-row-header.csv");
    expect(ok).toHaveLength(2);
    expect(rows[1]!.input).toMatchObject({ depIcao: "LFOP", arrIcao: "LFPN", out: "11:00", in: "12:20", registration: "F-GSTR", aircraftTypeIcao: "DR40", landingsDay: 2 });
    expect(rows[1]!.explicit.pic).toBe(80);
  });

  it("tab-separated text, BOM and quoted cells", () => {
    expect(read("tabs.tsv").ok).toHaveLength(1);
    expect(read("bom-quoted.csv").ok).toHaveLength(1);
  });
});

describe("cell readers", () => {
  it("durations", () => {
    expect(parseDuration("1:35")).toBe(95);
    expect(parseDuration("01:35:00")).toBe(95);
    expect(parseDuration("1h35")).toBe(95);
    expect(parseDuration("1h35m")).toBe(95);
    expect(parseDuration("95 min")).toBe(95);
    expect(parseDuration("1.5")).toBe(90);
    expect(parseDuration("1,25")).toBe(75);
  });

  it("dates", () => {
    expect(parseFlexibleDate("15/03/2024 00:00")).toBe("2024-03-15");
    expect(parseFlexibleDate("2024-03-15T00:00:00Z")).toBe("2024-03-15");
    expect(parseFlexibleDate("15-Mar-2024")).toBe("2024-03-15");
    expect(parseFlexibleDate("15 mars 2024")).toBe("2024-03-15");
    expect(parseFlexibleDate("Mar 15, 2024")).toBe("2024-03-15");
    expect(parseFlexibleDate("03/15/2024", "mdy")).toBe("2024-03-15");
    expect(parseFlexibleDate("45366")).toBe("2024-03-15");
  });

  it("delimiter from the table, not from a title line", () => {
    expect(detectDelimiter("Logbook, J. Dupont\nDate;From;To\n1;2;3\n4;5;6")).toBe(";");
    expect(detectDelimiter("a\tb\tc\n1\t2\t3")).toBe("\t");
  });

  it("Excel cells", () => {
    expect(sheetCellText(new Date(Date.UTC(1899, 11, 30, 1, 35)))).toBe("01:35");
    expect(sheetCellText(new Date(Date.UTC(2024, 2, 15)))).toBe("2024-03-15");
    expect(sheetCellText(1.25)).toBe("1.25");
    expect(sheetCellText(null)).toBe("");
  });
});

/**
 * Exports of other logbook apps, with their real column names (ForeFlight, MyFlightbook from their sources; the
 * others from public importers' samples): every flight read, simulator sessions recognised, times in the right unit.
 */
const readApp = (name: string, timezoneOf?: (c: string) => string | undefined) => {
  const text = readFileSync(new URL(`./fixtures/import/apps/${name}`, import.meta.url), "utf8").replace(/^﻿/, "");
  const a = analyseTable(parseCsv(text));
  const rows = rowsToFlights(a.rows, a.mapping, { dateOrder: a.dateOrder, timezoneOf });
  return { a, rows, ok: rows.filter((r) => !r.errors.length) };
};

describe("exports of other logbook apps", () => {
  it("ForeFlight: two sections, decimal hours, a flag column not taken for a flight number", () => {
    const { a, rows, ok } = readApp("foreflight-logbook.csv");
    expect(a.app).toBe("ForeFlight");
    expect(ok).toHaveLength(3);
    expect(rows[2]!.input).toMatchObject({ date: "2022-12-10", depIcao: "KPOU", arrIcao: "KHPN", out: "22:40", in: "00:01", registration: "N812RR", aircraftTypeIcao: "C172", landingsNight: 1 });
    expect(rows[2]!.input!.flightNumber).toBeUndefined();
    expect(rows[2]!.explicit).toMatchObject({ total: 84, night: 84, pic: 84 });
  });

  it("LogTen Pro: actual (not scheduled) times, simulator session", () => {
    const { a, rows, ok } = readApp("logten-pro-export-flights.txt");
    expect(a.app).toBe("LogTen");
    expect(ok).toHaveLength(3);
    expect(rows[0]!.input).toMatchObject({ out: "10:00", off: "10:12", on: "11:02", in: "11:10", flightNumber: "KL1023", registration: "PH-ABC" });
    expect(rows[1]!.input!.function).toBe("SIC");
    expect(rows[2]!.input).toMatchObject({ isFstd: true, fstdMin: 240 });
  });

  it("mccPILOTLOG: simulator flagged 'sim' with its total as session time", () => {
    const { ok, rows } = readApp("mccpilotlog-export.csv");
    expect(ok).toHaveLength(3);
    expect(rows[1]!.input).toMatchObject({ function: "SIC", registration: "PH-ABC" });
    expect(rows[2]!.input).toMatchObject({ isFstd: true, fstdMin: 180 });
  });

  it("CrewLounge: durations in minutes, registration without hyphen, previous experience left out", () => {
    const { a, rows, ok } = readApp("crewlounge-pilotlog-export.csv");
    expect(a.app).toBe("CrewLounge");
    expect(ok).toHaveLength(2);
    expect(rows[0]!.explicit.total).toBe(80);
    expect(rows[1]!.explicit).toMatchObject({ total: 86, night: 86, copilot: 86 });
    expect(rows[0]!.input).toMatchObject({ registration: "PH-XYZ", isFstd: false });
  });

  it("MyFlightbook: decimal hours, IMC as IFR, route split into airports", () => {
    const { rows, ok } = readApp("myflightbook-export.csv");
    expect(ok).toHaveLength(3);
    expect(rows[2]!.input).toMatchObject({ depIcao: "KPAE", arrIcao: "KPDX", registration: "N4321K", aircraftTypeIcao: "P28A" });
    expect(rows[2]!.explicit.total).toBe(141);
    expect(rows[0]!.explicit.ifr).toBe(24);
    expect(rows[1]!.input!.function).toBe("DUAL");
  });

  it("MyFlightbook: an airline pilot's export, with block times and flight properties", () => {
    const { a, rows, ok } = readApp("myflightbook-airline.csv");
    expect(a.app).toBe("MyFlightbook");
    expect(a.checks).toEqual([]);
    expect(ok).toHaveLength(5);
    // off-block before midnight UTC although the pilot dated the flight the day after; a night landing counts once
    expect(rows[0]!.input).toMatchObject({ date: "2026-05-01", out: "23:10", off: "23:22", on: "00:38", in: "00:45", flightNumber: "XX8020", registration: "HB-JCA", aircraftTypeIcao: "A220-300", function: "SIC", picName: "Anna Keller", landingsDay: 0, landingsNight: 1, takeoffsNight: 1, pilotFlying: true });
    expect(rows[0]!.explicit).toMatchObject({ total: 95, night: 45, ifr: 95, copilot: 95, multiPilot: 95, xc: 95 });
    // PICUS noted on top of the SIC time is not counted twice
    expect(rows[1]!.input).toMatchObject({ function: "PICUS", pilotFlying: false });
    expect(rows[1]!.explicit.picus).toBe(120);
    expect(rows[1]!.explicit.copilot).toBeUndefined();
    expect(rows[2]!.input).toMatchObject({ isFstd: true, fstdType: "FFS CH-101", fstdMin: 240 });
    // a local flight whose route is one airport
    expect(rows[3]!.input).toMatchObject({ depIcao: "LFPN", arrIcao: "LFPN", landingsDay: 5, landingsNight: 0 });
    // engine times that span the total are the block times; the airports in between are kept
    expect(rows[4]!.input).toMatchObject({ out: "14:00", in: "16:21", landingsDay: 2, landingsNight: 1, remarks: "Navigation · Route: LFPN LFOP LFRG LFPN" });
  });

  it("Safelog: split function columns added up, local times converted to UTC", () => {
    const { a, rows, ok } = readApp("safelog-export.csv", (c) => (c.startsWith("EH") ? "Europe/Amsterdam" : undefined));
    expect(a.app).toBe("Safelog");
    expect(ok).toHaveLength(3);
    expect(rows[0]!.input).toMatchObject({ out: "08:00", in: "08:50", function: "PIC" });
    expect(rows[0]!.explicit.pic).toBe(50);
    // 09:00 LOCAL in Amsterdam in January = 08:00 UTC
    expect(rows[1]!.input).toMatchObject({ out: "08:00", in: "08:45", function: "DUAL" });
    expect(rows[1]!.explicit.dual).toBe(45);
    expect(rows[2]!.input).toMatchObject({ isFstd: true, fstdType: "FNPT2", fstdMin: 75 });
  });

  it("Flylog: not mistaken for LogTen, every column found", () => {
    const { a, rows, ok } = readApp("flylog-export.csv");
    expect(a.app).toBe("Flylog");
    expect(ok).toHaveLength(2);
    expect(rows[1]!.input).toMatchObject({ flightNumber: "FL101", registration: "PH-FAKE", off: "16:20", on: "17:12" });
    expect(rows[1]!.explicit).toMatchObject({ total: 75, night: 40, copilot: 75 });
  });
});

describe("legs read from a document", () => {
  const leg = { date: "2021-08-03", dep: "LFPN", arr: "LFPN", out: "14:29", in: "15:30", totalMin: 61, aircraftType: "C172", registration: "F-HAEC", landingsDay: 1 };
  it("a paper logbook flight is not assumed IFR nor multi-pilot", () => {
    const [r] = legsToRows([leg], (c) => c, { function: "PIC", pilotFlying: false });
    expect(r!.input).toMatchObject({ ifr: false, operation: undefined, function: "PIC" });
  });
  it("an airline statement leg is multi-pilot IFR", () => {
    const [r] = legsToRows([leg], (c) => c, { function: "SIC", pilotFlying: false, airline: true });
    expect(r!.input).toMatchObject({ ifr: true, operation: "multi_pilot" });
  });
  it("what the document says wins", () => {
    const [r] = legsToRows([{ ...leg, ifrMin: 30, multiPilotMin: 0 }], (c) => c, { function: "PIC", pilotFlying: false, airline: true });
    expect(r!.input).toMatchObject({ ifr: true, operation: "single_pilot" });
  });
});

describe("simulator sessions and the pilot's choices", () => {
  it("a session read from the right page is an FSTD session, not a flight", () => {
    const [r] = legsToRows([{ date: "2021-08-18", dep: "", arr: "", fstdType: "FNPT II", fstdMin: 75, dualMin: 75 }], () => undefined, { function: "DUAL", pilotFlying: false });
    expect(r!.errors).toEqual([]);
    expect(r!.input).toMatchObject({ isFstd: true, fstdType: "FNPT II", fstdMin: 75, depIcao: "FSTD" });
  });
  it("VFR and dual for every flight of a student's page", () => {
    const rows = legsToRows([{ date: "2021-08-03", dep: "LFPN", arr: "LFPN", totalMin: 61, picMin: 61, ifrMin: 61 }], (c) => c, { function: "PIC", pilotFlying: false });
    const [r] = applyImportChoices(rows, { rules: "VFR", function: "DUAL" });
    expect(r!.input).toMatchObject({ ifr: false, function: "DUAL" });
    expect(r!.explicit).toMatchObject({ ifr: 0, pic: undefined, total: 61 });
  });
});

describe("complete logbook lines from a photo", () => {
  const known = new Set(["LFPN", "LFOX", "LFPT", "LFOZ"]);
  const toIcao = (c: string) => (known.has(c) ? c : undefined);
  it("a misread airport code is matched to the known one used on the page; an unknown one is kept to check", () => {
    const rows = legsToRows(
      [
        { date: "2021-08-03", dep: "LFPN", arr: "LFOX", totalMin: 61, registration: "FHAEC", aircraftType: "C172" },
        { date: "2021-08-04", dep: "LF0X", arr: "LFPH", totalMin: 62, registration: "fheel" },
        { date: "2021-08-05", dep: "LFPN", arr: "ABCD", totalMin: 60, registration: "PHABC" },
      ],
      toIcao,
      { function: "DUAL", pilotFlying: false },
    );
    expect(rows.map((r) => r.errors)).toEqual([[], [], []]);
    expect(rows[1]!.input).toMatchObject({ depIcao: "LFOX", arrIcao: "LFPN", registration: "F-HEEL" });
    expect(rows[0]!.input).toMatchObject({ registration: "F-HAEC", aircraftTypeIcao: "C172" });
    expect(rows[2]!.input).toMatchObject({ arrIcao: "ABCD", registration: "PH-ABC" });
    expect(rows[2]!.warnings).toEqual(["airport"]);
  });
  it("registrations get their national prefix", () => {
    expect([normalizeRegistration("FHAEC"), normalizeRegistration("G-EUUA"), normalizeRegistration("N172SP"), normalizeRegistration("ECmxv"), normalizeRegistration("HBZAB")]).toEqual(["F-HAEC", "G-EUUA", "N172SP", "EC-MXV", "HB-ZAB"]);
  });
});

describe("the check before importing", () => {
  const rows = legsToRows(
    [
      { date: "2021-08-03", dep: "LFPN", arr: "LFPN", out: "13:29", in: "15:30", totalMin: 61, landingsDay: 1 },
      { date: "2021-08-08", dep: "LFOX", arr: "LFPN", out: "15:38", in: "16:35", totalMin: 57, landingsDay: 1 },
    ],
    (c) => c,
    { function: "PIC", pilotFlying: false },
  );
  it("a corrected time, function and rules apply to that flight only", () => {
    const [a, b] = rows.map((r, i) => editImportedRow(r, i === 0 ? { out: "14:29", function: "PICUS", rules: "VFR" } : undefined));
    expect(a!.input).toMatchObject({ out: "14:29", function: "PICUS", ifr: false });
    expect(b!.input!.function).toBe("PIC");
  });
  it("a flight left out, and errors worked out again", () => {
    expect(editImportedRow(rows[0]!, { excluded: true }).excluded).toBe(true);
    expect(editImportedRow(rows[0]!, { dep: "" }).errors).toEqual(["route"]);
  });
  it("cross-country for the flights that land elsewhere", () => {
    const x = applyImportChoices(rows, { rules: "doc", function: "doc", xc: "other" });
    expect(x.map((r) => r.input!.xcMin)).toEqual([0, 57]);
  });
});

describe("training devices written as aircraft", () => {
  it("takes an EASA qualification number as a simulator, in a table, a PDF and against a flight already logged", () => {
    const a = analyseTable([
      ["Date", "From", "To", "Aircraft ID", "Aircraft Type", "Total Time", "PIC", "IFR"],
      ["2024-03-16", "EGLC", "LFLB", "EU-A0123", "C525 M2", "2:00", "2:00", "2:00"],
      ["2024-03-17", "EGLC", "LFLB", "F-HXYZ", "C525 M2", "2:00", "2:00", "2:00"],
    ]);
    const [sim, flight] = rowsToFlights(a.rows, a.mapping, { dateOrder: a.dateOrder });
    expect(sim!.input).toMatchObject({ isFstd: true, fstdMin: 120, registration: "EU-A0123" });
    expect(flight!.input).toMatchObject({ isFstd: false });
    const [leg] = legsToRows([{ date: "2024-03-16", dep: "EGLC", arr: "LFLB", registration: "EU-A0123", aircraftType: "C525 M2", totalMin: 120, picMin: 120 }], (c) => c, { function: "PIC", pilotFlying: true });
    expect(leg!.input).toMatchObject({ isFstd: true, fstdMin: 120, registration: "EU-A0123" });
    const base = { id: "a", date: "2024-03-16", outUtc: undefined, offUtc: undefined, deletedAt: null, registration: "EU-A0123" };
    const logged = { ...base, depIcao: "EGLC", arrIcao: "LFLB", totalMin: 120, isFstd: false, fstdMin: 0 };
    expect(findDuplicate({ ...base, id: "b", depIcao: "FSTD", arrIcao: "FSTD", totalMin: 0, isFstd: true, fstdMin: 120 } as never, [logged as never])?.flight.id).toBe("a");
  });

  it("takes a SIM registration or an ALSIM / FNPT type as a simulator session, not flight time", () => {
    const table = [
      ["flight_date", "departure_airport", "arrival_airport", "aircraft_registration", "aircraft_model", "total_flight_time", "landings_day", "is_simulator"],
      ["2019-06-04", "ZZZZ", "ZZZZ", "SIMAL2501", "AL250, ALSIM", "1:00", "0", ""],
      ["2019-12-08", "ZZZZ", "ZZZZ", "SIMFNTPIIX", "737-700, BBJ, C-40", "4:00", "0", ""],
      ["2020-08-11", "LFPN", "LFLC", "F-GRBZ", "TB20, SOCATA TRINIDAD", "2:13", "3", ""],
    ];
    const a = analyseTable(table);
    const rows = rowsToFlights(a.rows, a.mapping, { dateOrder: a.dateOrder });
    expect(rows[0]!.input).toMatchObject({ isFstd: true, fstdMin: 60, fstdType: "AL250, ALSIM" });
    expect(rows[1]!.input).toMatchObject({ isFstd: true, fstdMin: 240 });
    expect(rows[2]!.input).toMatchObject({ isFstd: false });
  });
});
