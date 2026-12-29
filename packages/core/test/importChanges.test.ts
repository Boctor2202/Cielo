import { describe, expect, it } from "vitest";
import { importChanges, type Flight } from "../src";

const f = (x: Partial<Flight>) => ({ id: "a", date: "2026-03-01", depIcao: "LFPB", arrIcao: "EGLF", totalMin: 70, picMin: 70, multiPilotMin: 0, function: "PIC", pilotFlying: false, isFstd: false, crew: [], ...x }) as unknown as Flight;
const say = (l: ReturnType<typeof importChanges>) => l.map((c) => `${c.label} ${c.flights}${c.amount ? ` ${c.amount}` : ""}`);

describe("what an import writes", () => {
  it("on flights already logged: only what changes", () => {
    const prev = f({});
    const next = f({ pilotFlying: true, lifusMin: 70, multiPilotMin: 70, crew: [{ role: "SIC", name: "Jane Sample" }], remarks: "x" });
    expect(say(importChanges([{ prev, next }, { prev, next: f({ lifusMin: 60 }) }], "fr"))).toEqual(["PF 1", "Noms de SIC 1", "LIFUS 2 +2:10", "Multipilote 1 +1:10", "Remarques 1"]);
    expect(importChanges([{ prev, next: prev }], "fr")).toEqual([]);
  });
  it("on new flights: PF, PM, names and times, not the obvious", () => {
    const pic = f({ pilotFlying: true, landingsDay: 1, registration: "F-TEST" });
    const sic = f({ function: "SIC", picMin: 0, copilotMin: 70, multiPilotMin: 70, picName: "Paul Demo" });
    expect(say(importChanges([{ next: pic }, { next: sic }], "en"))).toEqual(["PF 1", "PM 1", "PIC names 1", "PIC time 1 +1:10", "SIC time 1 +1:10", "Multi-pilot 1 +1:10", "Landings 1 +1"]);
  });
  it("says what is taken away too, and answers in English for an unknown language", () => {
    expect(say(importChanges([{ prev: f({ pilotFlying: true, landingsDay: 1 }), next: f({}) }], "xx"))).toEqual(["PM 1", "Landings 1 −1"]);
  });
});
