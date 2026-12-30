import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyseTable, cockpit, crewFields, crewFill, crewFromFields, crewStats, detailsFill, IMPORT_FIELDS, mappingToTitles, matchImported, parseCsv, rowsToFlights, titlesToMapping, type Flight, type ImportedRow } from "../src";

const read = (csv: string) => {
  const a = analyseTable(parseCsv(csv));
  return { a, rows: rowsToFlights(a.rows, a.mapping, { dateOrder: a.dateOrder }) };
};
const file = (name: string) => read(readFileSync(new URL(`./fixtures/import/apps/${name}`, import.meta.url), "utf8")).rows;
const crews = (rows: ImportedRow[]) => rows.filter((r) => r.input).map((r) => r.input!.crew ?? []);

const HEAD = "PILOTLOG_DATE;AC_REG;AF_DEP;AF_ARR;TIME_DEP;TIME_ARR;TIME_TOTAL;TIME_PIC;TIME_SIC;PILOT1_ID;PILOT1_NAME;PILOT2_ID;PILOT2_NAME;PILOT3_ID;PILOT3_NAME;REMARKS";
const CSV = [
  HEAD,
  "10-01-2026;FTEST;LFPB;EGGW;08:00;09:10;70;70;0;1;SELF;12;MARTIN Paul;;;",
  "10-01-2026;FTEST;EGGW;LFPB;11:00;12:10;70;70;0;1;SELF;12;MARTIN Paul;14;DUPONT Anne;",
  "11-01-2026;FTEST;LFPB;LFMN;08:00;09:30;90;0;90;13;LEROY Marc;1;SELF;;;",
  "12-01-2026;FTEST;LFMN;LFPB;08:00;09:30;90;90;0;1;SELF;;;;;",
].join("\n");
let n = 0;
const flight = (r: ImportedRow, crew = true): Flight =>
  ({
    id: `f${n++}`, date: r.input!.date, depIcao: r.input!.depIcao, arrIcao: r.input!.arrIcao, outUtc: `${r.input!.date}T${r.input!.out}:00Z`,
    totalMin: r.explicit.total, function: r.input!.function, picName: r.input!.picName, crew: crew ? r.input!.crew ?? [] : [], remarks: "mine", source: "import", isFstd: false,
  }) as unknown as Flight;

describe("the other pilots of an imported logbook", () => {
  it("reads the co-pilot and the others, by name, and leaves the pilot out", () => {
    expect(crews(read(CSV).rows)).toEqual([
      [{ name: "MARTIN Paul", role: "SIC" }],
      [{ name: "MARTIN Paul", role: "SIC" }, { name: "DUPONT Anne", role: "CREW" }],
      [],
      [],
    ]);
  });

  it("durations in minutes raise no doubt about the total", () => {
    expect(read([CSV, "13-01-2026;FTEST;LFMN;LFPB;08:00;09:30;90;90;0;1;SELF;;;;;"].join("\n")).a.checks).toEqual([]);
  });

  it("reads them from the other apps' files, never a time as a name", () => {
    expect(crews(file("flylog-export.csv"))).toEqual([[{ name: "John Roe", role: "SIC" }], []]);
    expect(crews(file("logten-pro-export-flights.txt"))[0]).toEqual([{ name: "John Smith", role: "SIC" }]);
    // logged as co-pilot: the name of the SIC is the pilot's own
    expect(file("myflightbook-airline.csv")[0]!.input).toMatchObject({ function: "SIC", picName: "Anna Keller" });
    expect(crews(file("myflightbook-airline.csv"))[0]).toEqual([]);
    expect(analyseTable(parseCsv(readFileSync(new URL("./fixtures/import/apps/myflightbook-airline.csv", import.meta.url), "utf8"))).mapping.sicName).toBeGreaterThan(0);
    for (const f of ["foreflight-logbook.csv", "safelog-export.csv", "myflightbook-export.csv"]) expect(crews(file(f)).flat()).toEqual([]);
    const t = read("Date,From,To,Out,In,Total,SIC,Co-pilot,PIC name\n2026-01-10,LFPB,EGGW,08:00,09:10,1:10,1:10,1:10,LEROY Marc");
    expect(crews(t.rows)).toEqual([[]]);
  });

  it("the same file again: no new flight, the missing names are added, the rest stays", () => {
    const { rows } = read(CSV);
    const logbook = rows.map((r) => flight(r, false)); // imported before the names were read
    const again = rows.map((r) => flight(r));
    const m = matchImported(again, logbook);
    expect(m.map((x) => x?.flight.id)).toEqual(logbook.map((f) => f.id)); // every row is a flight already there
    const fills = again.map((f, i) => crewFill(f, logbook[i]!, "now"));
    expect(fills.map((f) => f?.crew.length ?? 0)).toEqual([1, 2, 0, 0]);
    expect(fills[0]).toEqual({ ...logbook[0], crew: [{ name: "MARTIN Paul", role: "SIC" }], updatedAt: "now" });
    const after = logbook.map((f, i) => fills[i] ?? f);
    expect(crewStats(after).map((p) => [p.name, p.flights])).toEqual(expect.arrayContaining([["MARTIN Paul", 2], ["DUPONT Anne", 1], ["LEROY Marc", 1]]));
    // a third time: nothing left to do
    expect(again.map((f, i) => crewFill(f, after[i]!))).toEqual([null, null, null, null]);
  });

  it("keeps the first officer already named, and signed or locked flights", () => {
    const { rows } = read(CSV);
    const [f] = rows.map((r) => flight(r));
    expect(crewFill(f!, { ...f!, crew: [{ name: "Someone Else", role: "FO" }] })).toBeNull();
    expect(crewFill(f!, { ...f!, crew: [], signatureId: "s" })).toBeNull();
    expect(crewFill(f!, { ...f!, crew: [], locked: true })).toBeNull();
  });

  it("a layout learned before the names were read finds their columns", () => {
    const { a } = read(CSV);
    const stored = mappingToTitles(a.header, a.mapping);
    delete stored.sicName;
    delete stored.crew3Name;
    const m = titlesToMapping(a.header, stored, IMPORT_FIELDS);
    expect([m.sicName, m.crew3Name]).toEqual([a.mapping.sicName, a.mapping.crew3Name]);
    expect(m.copilot).toBe(a.mapping.copilot);
  });

  // LogTen's "Dynamic Export Flights (Tab)": the names shown on screen, no SIC time column (invented flights)
  const LOGTEN = [
    "Date\tFlight #\tAircraft ID\tAircraft Type\tFrom\tTo\tOut\tIn\tLIFUS\tDual Given\tDual Rcvd\tTotal Time\tNight\tPIC\tP1u/s\tXC\tActual Inst\tIFR\tSimulator\tPilot Flying\tPIC/P1 Crew\tSIC/P2 Crew\tObserver\tStudent\tDay T/O\tDay Ldg\tNight T/O\tNight Ldg\tRemarks\t",
    ...[1, 2, 3, 4, 5].map((d) => `2026-05-0${d}\tXX10${d}\tF-TSTA\tC510\tLFPB\tLFLY\t0800\t0900\t\t\t\t1:00\t\t1:00\t\t1:00\t0:30\t1:00\t\t1\tMERCIER Thomas\tDUPONT Anne\t\t\t1\t1\t\t\t\t`),
    "2026-05-06\t\tF-TSTA\tC510\tLFLY\tLFPB\t1000\t1100\t\t\t\t1:00\t\t\t\t1:00\t\t1:00\t\t\tLEROY Marc\tMERCIER Thomas\t\t\t\t\t\t\t\t",
    "2026-05-07\t\tF-TSTA\tC510\tLFLY\tLFPB\t1000\t1100\t\t1:00\t\t1:00\t\t1:00\t\t1:00\t\t1:00\t\t\tMERCIER Thomas\t\t\tPETIT Luc\t\t\t\t\t\"Test\nsecond line\"\t",
    "2026-05-08\t\tFS451\tC510\tEGLF\tEGLF\t1000\t1130\t\t\t1:30\t1:30\t\t\t\t1:30\t\t\t1:30\t1\t\t\t\t\t1\t1\t\t\t\t",
  ].join("\n");

  it("LogTen's dynamic export: names, not times; the pilot as co-pilot; students", () => {
    const { a, rows } = read(LOGTEN);
    expect(a.app).toBe("LogTen");
    expect(rows).toHaveLength(8);
    expect(rows[0]!.input).toMatchObject({ function: "PIC", flightNumber: "XX101", crew: [{ name: "DUPONT Anne", role: "SIC" }], actualImcMin: 30, ifrOverrideMin: 60 });
    expect(rows[5]!.input).toMatchObject({ function: "SIC", picName: "LEROY Marc" });
    expect(rows[5]!.input!.crew).toBeUndefined();
    expect(rows[5]!.explicit).toMatchObject({ copilot: 60, total: 60 });
    expect(rows[6]!.input).toMatchObject({ crew: [{ name: "PETIT Luc", role: "STUDENT" }] });
    expect(rows[7]!.input).toMatchObject({ isFstd: true, fstdMin: 90 });
  });

  it("completes a flight already there with what it lacks, and replaces nothing", () => {
    const base = { ...flight(read(CSV).rows[0]!, false), remarks: undefined, ifrMin: 0, nightMin: 0, xcMin: 0, actualImcMin: 0 } as Flight;
    const file = { ...base, id: "x", flightNumber: "XX1", registration: "F-TEST", remarks: "from file", ifrMin: 70, xcMin: 70, nightMin: 20, nightCalc: "manual", crew: [{ name: "MARTIN Paul", role: "SIC" }] } as Flight;
    expect(detailsFill(file, base, "now")).toEqual({ ...base, flightNumber: "XX1", registration: "F-TEST", remarks: "from file", ifrMin: 70, xcMin: 70, nightMin: 20, nightCalc: "manual", crew: file.crew, updatedAt: "now" });
    const full = { ...base, flightNumber: "MINE", registration: "F-MINE", remarks: "mine", ifrMin: 10, xcMin: 10, nightMin: 5, crew: [{ name: "Other", role: "SIC" }] } as Flight;
    expect(detailsFill(file, full)).toBeNull();
    // a night time Geardown worked out, or a flight time that differs: nothing taken
    expect(detailsFill({ ...base, nightMin: 20, nightCalc: "auto" } as Flight, base)).toBeNull();
    expect(detailsFill({ ...base, totalMin: 99, ifrMin: 99 } as Flight, base)).toBeNull();
    expect(detailsFill(file, { ...base, signatureId: "s" } as Flight)).toBeNull();
  });

  it("keeps the student and the first officer apart", () => {
    const base = { ...flight(read(CSV).rows[0]!, false), function: "PIC", isFstd: false } as Flight;
    const crew = [{ name: "PETIT Luc", role: "STUDENT" }, { name: "MARTIN Paul", role: "SIC" }];
    expect(crewFields({ function: "PIC", crew })).toEqual({ second: "MARTIN Paul", student: "PETIT Luc", others: "" });
    expect(crewFromFields(crew, { function: "FI", second: "MARTIN Paul", student: "PETIT Luc", others: "" }).map((m) => m.role)).toEqual(["SIC", "STUDENT"]);
    expect(crewFromFields([], { function: "FI", student: "PETIT Luc" })).toEqual([{ name: "PETIT Luc", role: "STUDENT" }]);
    const people = crewStats([{ ...base, crew }, { ...base, id: "2", crew: [{ name: "Luc PETIT", role: "SIC" }] }]);
    expect(people.find((x) => x.key === "luc petit")).toMatchObject({ flights: 2, asSic: 1, asStudent: 1 });
    expect(people.find((x) => x.key === "martin paul")).toMatchObject({ asSic: 1, asStudent: 0 });
    expect(cockpit({ ...base, crew: [crew[0]!] })!.pilots[1]).toMatchObject({ name: "PETIT Luc", student: true });
    // a student already there does not keep the first officer of the file out
    expect(crewFill({ ...base, crew }, { ...base, crew: [crew[0]!] })!.crew).toEqual(crew);
  });

  it("counts the flights flown: a mark, or a blank, in LogTen's Pilot Flying column", () => {
    const { a, rows } = read(LOGTEN);
    expect(a.mapping.pilotFlying).toBe(19);
    expect(rows.map((r) => r.explicit.pilotFlying)).toEqual([true, true, true, true, true, false, false, true]);
    expect(rows[6]!.input!.pilotFlying).toBe(false);
    const logged = { ...flight(read(CSV).rows[0]!, false), source: "import", pilotFlying: false } as Flight;
    const same = { ...logged, id: "x" } as Flight;
    expect(detailsFill(same, logged, "now", { pilotFlying: true })).toEqual({ ...logged, pilotFlying: true, updatedAt: "now" });
    expect(detailsFill(same, logged, "now", { pilotFlying: false })).toBeNull();
    // the landings of the file say otherwise: corrected, but never against a landing already logged
    expect(detailsFill(same, { ...logged, pilotFlying: true }, "now", { pilotFlying: false })).toMatchObject({ pilotFlying: false });
    expect(detailsFill(same, { ...logged, pilotFlying: true, landingsDay: 1 }, "now", { pilotFlying: false })).toBeNull();
    expect(detailsFill(same, { ...logged, source: "manual" } as Flight, "now", { pilotFlying: true })).toBeNull();
  });

  it("gives its function to a flight logged without any function time", () => {
    const base = { ...flight(read(CSV).rows[0]!, false), picusMin: 0, dualMin: 0, instructorMin: 0, examinerMin: 0 } as Flight;
    const logged = { ...base, function: "PIC", picName: undefined, picMin: 0, copilotMin: 0, crew: [] } as Flight;
    const file = { ...base, id: "x", function: "SIC", picName: "LEROY Marc", picMin: 0, copilotMin: base.totalMin, crew: [] } as Flight;
    expect(detailsFill(file, logged)).toMatchObject({ function: "SIC", picName: "LEROY Marc", copilotMin: base.totalMin, picMin: 0 });
    expect(detailsFill(file, { ...logged, picMin: base.totalMin })).toBeNull();
  });
});
