import { describe, expect, it } from "vitest";
import { writeFileSync, mkdirSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { sumFlights, type Flight } from "@cielo/core";
import { buildLogbookPdf, scopeFlights, scopeLabel, twelveMonthsBefore } from "../src";

// one flight a week for two years, ending 1 December 2026
const flight = (i: number): Flight => {
  const d = new Date(Date.UTC(2026, 11, 1) - i * 7 * 86400000).toISOString().slice(0, 10);
  return {
    id: `f${i}`, createdAt: "", updatedAt: "", pilotId: "p", date: d, source: "manual", depIcao: "LFPG", arrIcao: "LFMN",
    outUtc: `${d}T08:00:00.000Z`, inUtc: `${d}T09:35:00.000Z`, totalMin: 95, airMin: 80, singlePilotSeMin: 0, singlePilotMeMin: 0, multiPilotMin: 95,
    function: "SIC", picMin: 0, picusMin: 0, copilotMin: 95, dualMin: 0, instructorMin: 0, examinerMin: 0, nightMin: 0, ifrMin: 95, actualImcMin: 0, xcMin: 0,
    nightCalc: "auto", takeoffsDay: 1, takeoffsNight: 0, landingsDay: 1, landingsNight: 0, pilotFlying: true, approaches: [], isFstd: false, fstdMin: 0, crew: [], locked: false,
  } as Flight;
};
const all = Array.from({ length: 105 }, (_, i) => flight(i)); // 105 flights: 6 pages of 20 (the last with 5)

describe("export scope", () => {
  it("takes the real last 3 pages of the logbook", () => {
    const s = scopeFlights(all, "lastPages", { layout: "EASA", today: "2026-12-08" });
    expect(s.totalPages).toBe(6);
    expect(s.firstPageNo).toBe(4);
    expect(s.flights.length).toBe(45); // pages 4 and 5 full, page 6 with 5 flights
    expect(s.before.length).toBe(60);
    expect(s.flights[0]!.date < s.flights.at(-1)!.date).toBe(true);
    expect(scopeLabel(s, "lastPages", "2026-12-08")).toBe("Last 3 pages (pages 4-6 of 6)");
  });
  it("gives the whole logbook when it has 3 pages or fewer", () => {
    const s = scopeFlights(all.slice(0, 30), "lastPages", { layout: "EASA", today: "2026-12-08" });
    expect(s.flights.length).toBe(30);
    expect(s.firstPageNo).toBe(1);
    expect(s.before.length).toBe(0);
  });
  it("takes the last 12 months from the same day a year ago", () => {
    expect(twelveMonthsBefore("2026-12-08")).toBe("2025-12-08");
    expect(twelveMonthsBefore("2028-02-29")).toBe("2027-03-01");
    const s = scopeFlights(all, "last12Months", { today: "2026-12-08" });
    expect(s.flights.every((f) => f.date >= "2025-12-08")).toBe(true);
    expect(s.before.every((f) => f.date < "2025-12-08")).toBe(true);
    expect(s.flights.length + s.before.length).toBe(105);
    expect(s.flights.length).toBe(52); // 1 Dec 2026 back to 9 Dec 2025
  });
  it("leaves out deleted flights", () => {
    const s = scopeFlights([...all.slice(0, 3), { ...flight(200), deletedAt: "2026-12-01T00:00:00Z" }], "all", { today: "2026-12-08" });
    expect(s.flights.length).toBe(3);
  });
  it("prints the last pages with their page numbers and carried totals", async () => {
    const s = scopeFlights(all, "lastPages", { layout: "EASA", today: "2026-12-08" });
    const bytes = await buildLogbookPdf(s.flights, {
      layout: "EASA", pilotName: "Camille Martin", periodLabel: scopeLabel(s, "lastPages", "2026-12-08"),
      opening: sumFlights(s.before), firstPageNo: s.firstPageNo, totalPages: s.totalPages,
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1 + 3); // cover + 3 pages
    mkdirSync("test/out", { recursive: true });
    writeFileSync("test/out/EASA-last-pages.pdf", bytes);
  });
});
