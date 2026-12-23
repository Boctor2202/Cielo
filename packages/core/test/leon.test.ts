import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { leonCrew, parseLeonRoster, type PdfTextItem } from "../src";

const pages = JSON.parse(readFileSync(new URL("./fixtures/leon-items.json", import.meta.url), "utf8")) as PdfTextItem[][];

describe("parseLeonRoster", () => {
  const r = parseLeonRoster(pages)!;
  const legs = r.events.filter((e) => e.kind === "FLIGHT");

  it("reads the header", () => {
    expect(r.timeBasis).toBe("UTC");
    expect(r.pilotName).toBe("Test Pilot");
  });

  it("puts every leg on the day of its block, with times, airports and aircraft", () => {
    expect(legs.map((l) => `${l.date} ${l.start} ${l.dep}-${l.arr} ${l.end}`)).toEqual([
      "2026-11-15 14:07 LFBZ-LFPB 15:37",
      "2026-11-15 19:42 LFPB-LFBD 20:54",
      "2026-11-15 22:37 LFBD-LEVT 23:27",
      "2026-11-18 19:30 LEVT-LEMD 20:30",
      "2026-11-18 21:32 LEMD-LFPB 23:30",
      "2026-11-24 06:00 LFPB-EHLE 07:13",
      "2026-11-24 08:00 EHLE-EDLV 08:40",
      "2026-11-24 17:45 EDLV-LFPB 18:48",
      "2026-11-26 16:30 LFPB-LIML 17:56",
      "2026-11-28 10:00 LIML-LFPB 11:27",
    ]);
    expect(legs.every((l) => l.aircraftType === "C68A" && l.aircraftReg === "9H-J4K")).toBe(true);
    expect(legs.map((l) => l.report)).toEqual(["13:30", null, null, "18:30", null, "05:00", null, null, "15:30", "09:00"]);
  });

  it("joins the two-line ON days into one stand-by each", () => {
    const on = r.events.filter((e) => e.kind === "STANDBY");
    expect(on[0]).toMatchObject({ date: "2026-11-14", start: "23:00", end: "22:59", endDayOffset: 1 });
    expect(on.every((e) => e.endDayOffset === 1)).toBe(true);
    // one stand-by per local day from 15 to 30 November, plus the one starting on the 30th
    expect(on.length).toBe(17);
  });
});

describe("printedDutiesToEvents", () => {
  it("turns printed UTC duties into roster events", async () => {
    const { printedDutiesToEvents } = await import("../src/leon");
    const ev = printedDutiesToEvents(
      [{ kind: "FLIGHT", date: "2026-11-15", report: "05:30", start: "06:30", end: "08:10", endDayOffset: 0, flightNumber: "ABC12", dep: "LBG", arr: "LFMN", aircraftReg: "9h-j4k", aircraftType: null, title: null }],
      "UTC",
      { pilotId: "p", rosterId: "r", toIcao: (c) => (c === "LBG" ? "LFPB" : c), timezoneOf: () => "Europe/Paris" },
    );
    expect(ev[0]).toMatchObject({ depIcao: "LFPB", arrIcao: "LFMN", startUtc: "2026-11-15T06:30:00.000Z", endUtc: "2026-11-15T08:10:00.000Z", reportUtc: "2026-11-15T05:30:00.000Z", aircraftReg: "9H-J4K" });
  });
  it("converts local times with the airport time zone", async () => {
    const { printedDutiesToEvents } = await import("../src/leon");
    const ev = printedDutiesToEvents(
      [{ kind: "FLIGHT", date: "2026-07-01", report: null, start: "23:30", end: "01:10", endDayOffset: 0, flightNumber: null, dep: "LFPB", arr: "LFMN", aircraftReg: null, aircraftType: null, title: null }],
      "local",
      { pilotId: "p", rosterId: "r", toIcao: (c) => c, timezoneOf: () => "Europe/Paris" },
    );
    expect(ev[0]!.startUtc).toBe("2026-07-01T21:30:00.000Z");
    expect(ev[0]!.endUtc).toBe("2026-07-01T23:10:00.000Z");
  });
});

describe("days written out in full", () => {
  it("reads “Scheduled Break” and “Leave” lines without times as all-day days off and leave", () => {
    const copy = JSON.parse(JSON.stringify(pages)) as PdfTextItem[][];
    const items = copy[0]!;
    const ons = items.filter((i) => i.s.trim() === "ON");
    ons.forEach((o, n) => {
      o.s = n < 4 ? "Scheduled Break" : "Leave";
      for (let k = items.length - 1; k >= 0; k--) if (Math.abs(items[k]!.y - o.y) < 1.5 && /^\d{2}:\d{2}$/.test(items[k]!.s.trim())) items.splice(k, 1);
    });
    const r = parseLeonRoster(copy)!;
    const off = r.events.filter((e) => e.kind === "OFF");
    expect(off.length).toBeGreaterThan(0);
    expect(off.every((e) => e.start === null && e.end === null && e.title === "Scheduled Break")).toBe(true);
    // two printed lines for a day give one event
    expect(new Set(off.map((e) => e.date)).size).toBe(off.length);
    expect(r.events.some((e) => e.kind === "LEAVE" && e.title === "Leave")).toBe(true);
    expect(r.events.filter((e) => e.kind === "FLIGHT")).toHaveLength(10);
  });
});

describe("Leon crew", () => {
  it("reads the captain and the other crew, leaving the pilot out", () => {
    const r = parseLeonRoster(pages)!;
    const legs = r.events.filter((e) => e.kind === "FLIGHT");
    expect(legs[0]!.function).toBe("FO");
    expect(legs[0]!.crew).toEqual([{ name: "CWE01", role: "CPT" }, { name: "CFT01", role: "CREW" }]);
    expect(legs.at(-1)!.crew?.[0]).toEqual({ name: "FPU01", role: "CPT" });
  });
  it("leaves the captain out when the pilot is the captain", () => {
    expect(leonCrew("CWE01-PIL01 / CFT01", "CPT")).toEqual([{ name: "PIL01", role: "FO" }, { name: "CFT01", role: "CREW" }]);
  });
});
