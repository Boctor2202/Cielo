import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { analyseTable, parseCsv } from "@cielo/core";
import { buildLogbookPdf } from "@cielo/export";
import { AirportIndex, expandAirports, type AirportFile } from "@cielo/reference-data";
import file from "@cielo/reference-data/airports.json";
import { convert, SAMPLE_CSV, sourceFromPdf, sourceFromTable } from "../src/lib/converter";
import { parseGeardownPdf } from "../src/lib/geardownPdf";
import { pdfText } from "../src/lib/pdfPages";

const airports = new AirportIndex(expandAirports(file as unknown as AirportFile));
const core = join(__dirname, "../../../packages/core/test");
const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));

describe("the public converter", () => {
  it("the sample file: every flight, the totals of the file, night consistent with the calculation", () => {
    const r = convert(sourceFromTable(parseCsv(SAMPLE_CSV)), airports, { function: "PIC" });
    expect(r.flights).toHaveLength(6);
    expect(r.check.rejected).toEqual([]);
    for (const l of r.check.lines) if (l.file !== undefined) expect([l.field, l.geardown]).toEqual([l.field, l.file]);
    expect(r.noFunction).toBe(0);
    expect(r.totals.multiPilotMin).toBe(r.totals.totalMin);
    // the night written in the sample is the one worked out from the route
    const noNight = parseCsv(SAMPLE_CSV).map((x) => x.filter((_, i) => i !== 12));
    const c = convert(sourceFromTable(noNight), airports, { function: "PIC" });
    expect(c.flights.map((f) => f.nightMin)).toEqual(r.flights.map((f) => f.nightMin));
  });

  for (const f of files(join(core, "fixtures/import")))
    it(`${f.split("/").pop()}: the converted totals are the file's`, () => {
      const r = convert(sourceFromTable(parseCsv(readFileSync(f, "utf8"))), airports, { function: "PIC" });
      expect(r.flights.length).toBeGreaterThan(0);
      const total = r.check.lines.find((l) => l.field === "total")!;
      if (total.file !== undefined) expect(Math.abs(total.file - total.geardown)).toBe(0);
      expect(r.first! <= r.last!).toBe(true);
    });

  it("a LogTen and a Logger PDF", () => {
    for (const n of ["fixtures-logten-easa.json", "fixtures-logger-easa.json"]) {
      const j = JSON.parse(readFileSync(join(core, n), "utf8"));
      const s = sourceFromPdf(Array.isArray(j) ? j : j.pages);
      expect(convert(s, airports, { function: "PIC" }).flights.length).toBeGreaterThan(0);
    }
  });

  it("a file without any function: the pilot's choice applies, and it is said", () => {
    const s = sourceFromTable(parseCsv("Date,From,To,Out,In,Registration,Type\n2026-05-02,LFPG,LFMN,07:10,08:45,F-HXYZ,A320\n2026-05-02,LFMN,LFPG,09:40,11:20,F-HXYZ,\n"));
    const r = convert(s, airports, { function: "SIC" });
    expect(r.noFunction).toBe(2);
    expect([r.totals.copilotMin, r.totals.picMin]).toEqual([195, 0]);
    // the second line takes the type of the first, same registration
    expect(r.flights[1]!.aircraftTypeIcao).toBe("A320");
  });

  const LOGTEN = "Date,From,To,Out,In,Aircraft ID,Aircraft Type,Total Time,PIC,Night,Simulator,Day Ldg,Remarks\n";
  it("a LogTen file with a previous logbook, a simulator session and empty cells: the file's own totals", () => {
    const s = sourceFromTable(parseCsv(LOGTEN + "2020-01-01,LFPG,LFPG,,,FICTIF,FICTIF,1000:00,800:00,50:00,,900,totaux antérieurs\n2026-11-05,LFPG,LEMD,16:05,18:17,F-HXYZ,A320,2:12,2:12,,,1,\n2026-11-06,LEMD,LFPG,05:50,07:55,F-HXYZ,A320,2:00,,0:30,,0,\n2026-11-07,LFPG,LFMN,07:10,08:45,F-HXYZ,A320,1:30,1:30,,,1,\n"));
    const r = convert(s, airports, { function: "FILE" });
    const line = (f: string) => r.lines.find((l) => l.field === f)!;
    expect(r.opening.totalMin).toBe(60_000);
    expect(line("total")).toMatchObject({ file: 60_000 + 132 + 120 + 90, converted: 60_000 + 132 + 120 + 90, differs: false });
    // the night cell left empty is no night, the flight without function time stays without
    expect(line("night")).toMatchObject({ file: 3030, converted: 3030 });
    expect(line("pic")).toMatchObject({ file: 48_000 + 222, converted: 48_000 + 222 });
    expect(line("landings").converted).toBe(902);
    expect([r.noFunction, r.totals.copilotMin]).toEqual([1, 0]);
    expect(convert(s, airports, { function: "SIC" }).totals.copilotMin).toBe(120);
    expect(r.totals.totalMin).toBe(line("total").converted);
  });

  it("Geardown's own EASA PDF is read back: same totals, page by page", async () => {
    const head = "Date,From,To,Out,In,Aircraft ID,Aircraft Type,Total Time,PIC,SIC,PICUS,Night,IFR,Simulator,Day Ldg,PIC name,Remarks\n";
    const lines = Array.from({ length: 45 }, (_, i) => {
      const day = `2026-11-${String((i % 28) + 1).padStart(2, "0")}`;
      if (i % 15 === 7) return `${day},,,,,,A320,,,,,,,4:00,,,recurrent`;
      return i % 3 ? `${day},LFPG,LEMD,16:05,18:17,VP-BXYZ,A320,2:12,,2:12,,0:40,2:12,,0,Alexandra Longname,note ${i}` : `${day},LEMD,LFPG,05:50,07:55,F-HXYZ,C680,2:05,2:05,,,,2:05,,1,,`;
    });
    const s = sourceFromTable(parseCsv(`${head}2020-01-01,LFPG,LFPG,,,FICTIF,FICTIF,1880:53,1484:17,,,50:00,484:17,,1900,,totaux antérieurs\n${lines.join("\n")}`));
    const r = convert(s, airports, { function: "FILE" });
    const pages = await pdfText(await buildLogbookPdf(r.flights, { layout: "EASA", pilotName: "Thomas Mercier", opening: r.opening }), 100);
    const own = parseGeardownPdf(pages)!;
    expect(own.checked).toEqual({ pages: 3, mismatches: 0 });
    expect(own.legs).toHaveLength(r.flights.length);
    const again = convert(sourceFromPdf(pages), airports, { function: "PIC" });
    expect(again.check.rejected).toEqual([]);
    const keys = ["totalMin", "picMin", "copilotMin", "nightMin", "ifrMin", "multiPilotMin", "landingsDay", "takeoffsDay", "fstdMin"] as const;
    for (const k of keys) expect([k, again.totals[k]]).toEqual([k, r.totals[k]]);
    expect(again.flights.map((f) => [f.date, f.depIcao, f.registration]).sort()).toEqual(r.flights.map((f) => [f.date, f.depIcao, f.registration]).sort());
  });

  it("days before months can be chosen", () => {
    const s = sourceFromTable(parseCsv("Date,From,To,Total,PIC\n02/03/2026,LFPG,LFMN,1:35,1:35\n04/03/2026,LFMN,LFPG,1:40,1:40\n"));
    expect(convert(s, airports, { function: "PIC", dateOrder: "dmy" }).first).toBe("2026-03-02");
    expect(convert(s, airports, { function: "PIC", dateOrder: "mdy" }).first).toBe("2026-02-03");
  });

  it("a file that is not a logbook is refused", () => {
    expect(() => sourceFromTable(parseCsv("name,price\nx,3\n"))).toThrow("columns");
    expect(() => sourceFromPdf([[{ x: 1, y: 1, s: "Invoice" }]])).toThrow("pdf");
  });

  it("the EASA PDF is built, 10,000 flights included", async () => {
    const r = convert(sourceFromTable(parseCsv(SAMPLE_CSV)), airports, { function: "PIC" });
    const many = Array.from({ length: 10_000 }, (_, i) => ({ ...r.flights[i % 6]!, id: String(i) }));
    const t = Date.now();
    expect((await buildLogbookPdf(many, { layout: "EASA", pilotName: "A", opening: r.opening })).length).toBeGreaterThan(100_000);
    console.log("10,000 flights:", Date.now() - t, "ms");
  }, 60_000);
});
