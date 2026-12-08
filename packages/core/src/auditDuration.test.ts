import { describe, expect, it } from "vitest";
import { auditLogbook } from "./audit";
import type { Flight } from "./types";

const f = (over: Partial<Flight>): Flight => ({
  id: "a", createdAt: "", updatedAt: "", pilotId: "p", date: "2008-09-19", source: "import", depIcao: "LFTF", arrIcao: "LFPN", registration: "F-HAMP",
  totalMin: 165, airMin: 165, singlePilotSeMin: 165, singlePilotMeMin: 0, multiPilotMin: 0, function: "PIC", picMin: 165, picusMin: 0, copilotMin: 0,
  dualMin: 0, instructorMin: 0, examinerMin: 0, nightMin: 0, ifrMin: 0, actualImcMin: 0, xcMin: 0, nightCalc: "auto", takeoffsDay: 1, takeoffsNight: 0,
  landingsDay: 1, landingsNight: 0, pilotFlying: true, approaches: [], isFstd: false, fstdMin: 0, crew: [], locked: false, ...over,
}) as Flight;
const opts = { today: "2026-12-08", airports: () => undefined };

describe("audit of flights without block times", () => {
  it("only notes a flight time written without times", () => {
    const codes = auditLogbook([f({})], opts).filter((i) => i.code === "durationOnly" || i.code === "missingTimes");
    expect(codes).toEqual([{ flightId: "a", code: "durationOnly", severity: "info", params: undefined }]);
  });
  it("still flags a flight with neither times nor a flight time", () => {
    const codes = auditLogbook([f({ totalMin: 0, airMin: 0, singlePilotSeMin: 0, picMin: 0 })], opts).filter((i) => i.code === "missingTimes");
    expect(codes[0]?.severity).toBe("error");
  });
});
