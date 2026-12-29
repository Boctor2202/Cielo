import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyseTable, crewFill, crewStats, IMPORT_FIELDS, mappingToTitles, matchImported, parseCsv, rowsToFlights, titlesToMapping, type Flight, type ImportedRow } from "../src";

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
});
