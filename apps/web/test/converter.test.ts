import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { analyseTable, parseCsv } from "@cielo/core";
import { buildLogbookPdf } from "@cielo/export";
import { AirportIndex, expandAirports, type AirportFile } from "@cielo/reference-data";
import file from "@cielo/reference-data/airports.json";
import { convert, SAMPLE_CSV, sourceFromPdf, sourceFromTable } from "../src/lib/converter";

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
      if (total.file !== undefined) expect(Math.abs(total.file - total.geardown)).toBeLessThanOrEqual(r.flights.length);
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
