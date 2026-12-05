import { describe, expect, it } from "vitest";
import { deriveFlightTimes, type FlightFormInput } from "./flight";

const base: FlightFormInput = { date: "2017-03-18", depIcao: "LFPG", arrIcao: "LFMN", function: "SIC", ifr: true, pilotFlying: false, isFstd: false, operation: "multi_pilot" };
const ctx = { airports: () => undefined };

describe("a flight logged without times", () => {
  it("counts its written flight time in the total and the other columns", () => {
    const d = deriveFlightTimes({ ...base, durationMin: 95 }, ctx);
    expect(d.totalMin).toBe(95);
    expect(d.multiPilotMin).toBe(95);
    expect(d.copilotMin).toBe(95);
    expect(d.ifrMin).toBe(95);
  });
  it("lets the block times win once they are given", () => {
    expect(deriveFlightTimes({ ...base, durationMin: 95, out: "08:00", in: "09:10" }, ctx).totalMin).toBe(70);
  });
  it("counts nothing for a simulator session's flight time", () => {
    expect(deriveFlightTimes({ ...base, isFstd: true, durationMin: 95 }, ctx).totalMin).toBe(0);
  });
});
