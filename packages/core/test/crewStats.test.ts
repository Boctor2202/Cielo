import { describe, expect, it } from "vitest";
import { canonicalFlightContent, cockpit, crewFields, crewFromFields, crewOf, crewStats, mergeCrew, mergeSuggestions, personKey, searchCrew, type Flight } from "../src";

let n = 0;
const fl = (p: Partial<Flight> = {}): Flight =>
  ({ id: `f${++n}`, pilotId: "p", date: "2026-12-01", depIcao: "LFPO", arrIcao: "LFMN", totalMin: 60, multiPilotMin: 60, fstdMin: 0, isFstd: false, function: "SIC", pilotFlying: true, crew: [], signatureId: null, ...p }) as Flight;
const ME = "Thomas Mercier";

describe("names", () => {
  it("is one person however the name is written", () => {
    expect(personKey("DUFOUR, Maxime")).toBe(personKey("Maxime  Dufour"));
    expect(personKey("Cdt Élodie Bréau")).toBe(personKey("breau elodie"));
    expect(personKey("FO")).toBe("fo");
    expect(personKey("Иван Петров")).not.toBe("");
  });
});

describe("the crew of a flight", () => {
  it("leaves the pilot out", () => {
    expect(crewOf(fl({ function: "PIC", picName: "SELF", crew: [{ name: "Jane Roe", role: "SIC" }] }), ME).map((p) => p.name)).toEqual(["Jane Roe"]);
    expect(crewOf(fl({ picName: "MERCIER Thomas" }), ME)).toEqual([]);
  });
  it("counts the captain once, in the PIC column and in the roster", () => {
    const f = fl({ picName: "Warnke", crew: [{ name: "CWE01", role: "CPT" }, { name: "CFT01", role: "CREW" }] });
    expect(crewOf(f, ME).map((p) => [p.name, p.seat])).toEqual([["Warnke", "pic"], ["CFT01", "other"]]);
  });
  it("shows the pilot in command first and who was flying", () => {
    const sic = cockpit(fl({ picName: "Maxime Dufour", pilotFlying: false }), ME)!;
    expect(sic.pilots).toEqual([{ name: "Maxime Dufour", self: false, pf: true }, { name: ME, self: true, pf: false }]);
    const pic = cockpit(fl({ function: "PIC", crew: [{ name: "Jane Roe", role: "SIC" }], pilotFlying: true }), ME)!;
    expect(pic.pilots.map((p) => [p.self, p.pf])).toEqual([[true, true], [false, false]]);
    expect(cockpit(fl({ picName: undefined }), ME)).toBeNull();
    expect(cockpit(fl({ isFstd: true, picName: "Dufour" }), ME)!.pilots.some((p) => p.pf)).toBe(false);
  });
});

describe("the form", () => {
  it("writes, changes and clears the first officer", () => {
    const a = crewFromFields([], { function: "PIC", second: " Jane  Roe ", others: "Ann, Bob" });
    expect(a).toEqual([{ name: "Jane Roe", role: "SIC" }, { name: "Ann", role: "CREW" }, { name: "Bob", role: "CREW" }]);
    expect(crewFields(fl({ function: "PIC", crew: a }))).toEqual({ second: "Jane Roe", student: "", others: "Ann, Bob" });
    expect(crewFromFields(a, { function: "PIC", second: "", others: "Ann" })).toEqual([{ name: "Ann", role: "CREW" }]);
  });
  it("keeps the roles of the roster, and its captain until another is written", () => {
    const old = [{ name: "CWE01", role: "CPT" }, { name: "CFT01", role: "CREW" }];
    const v = crewFields(fl({ crew: old }));
    expect(crewFromFields(old, { function: "SIC", ...v })).toEqual(old);
    expect(crewFromFields(old, { function: "SIC", ...v, picChanged: true })).toEqual([old[1]]);
    expect(crewFromFields([{ name: "CXX02", role: "FO" }], { function: "PIC", second: "CXX02" })).toEqual([{ name: "CXX02", role: "FO" }]);
  });
  it("drops the first officer when the pilot becomes one", () => {
    expect(crewFromFields([{ name: "Jane Roe", role: "SIC" }], { function: "SIC", second: "Jane Roe", others: "" })).toEqual([]);
  });
});

describe("statistics", () => {
  const flights = [
    fl({ picName: "Maxime Dufour", date: "2026-12-03", pilotFlying: true }),
    fl({ picName: "DUFOUR Maxime", date: "2026-12-05", pilotFlying: false }),
    fl({ picName: "Maxime Dufour", date: "2026-11-05", isFstd: true, totalMin: 0, multiPilotMin: 0, fstdMin: 240 }),
    fl({ picName: "Dufour", date: "2026-10-01" }),
    fl({ picName: "Dufour", deletedAt: "2026-12-01T00:00:00Z" }),
  ];
  it("adds up what was flown together", () => {
    const [d, s] = crewStats(flights, ME);
    expect(d).toMatchObject({ name: "Maxime Dufour", flights: 2, minutes: 120, sims: 1, simMin: 240, first: "2026-11-05", last: "2026-12-05", myPf: 1, theirPf: 1, asPic: 3 });
    expect(d!.list[0]!.date).toBe("2026-12-05");
    expect(s).toMatchObject({ name: "Dufour", flights: 1 });
  });
  it("suggests names typed before", () => {
    expect(searchCrew("max", crewStats(flights, ME))).toEqual(["Maxime Dufour"]);
    expect(searchCrew("duf", crewStats(flights, ME))).toEqual(["Maxime Dufour", "Dufour"]);
    expect(searchCrew(" ", crewStats(flights, ME))).toEqual([]);
  });
});

describe("merging", () => {
  const sug = (...names: string[]) => mergeSuggestions(crewStats(names.map((x) => fl({ picName: x })), ME)).map((s) => [s.from.name, s.into.name]);
  it("proposes the surname alone, an initial, a slip", () => {
    expect(sug("Dufour", "Maxime Dufour")).toEqual([["Dufour", "Maxime Dufour"]]);
    expect(sug("M. Dufour", "Maxime Dufour")).toEqual([["M. Dufour", "Maxime Dufour"]]);
    expect(sug("Maxime Dufour", "Maxime Dufour", "Maxime Dufourr")).toEqual([["Maxime Dufourr", "Maxime Dufour"]]);
    expect(sug("Dufour", "M Dufour", "Maxime Dufour").every(([, to]) => to === "Maxime Dufour")).toBe(true);
  });
  it("does not guess between two people, nor on codes or first letters", () => {
    expect(sug("Dufour", "Maxime Dufour", "Paul Dufour")).toEqual([]);
    expect(sug("CWE01", "CWE02")).toEqual([]);
    expect(sug("Jean Martin", "Jeanne Marton")).toEqual([]);
    expect(sug("Paul Dufour", "Maxime Dufour")).toEqual([]);
  });
  it("forgets a suggestion the pilot refused", () => {
    const s = crewStats([fl({ picName: "Dufour" }), fl({ picName: "Maxime Dufour" })], ME);
    expect(mergeSuggestions(s, [mergeSuggestions(s)[0]!.id])).toEqual([]);
  });
  it("writes one name everywhere and keeps signatures valid", () => {
    const signed = fl({ picName: "dufour", signatureId: "s1", locked: true });
    const all = [fl({ picName: "dufour" }), signed, fl({ picName: "Maxime Dufour" }), fl({ function: "PIC", crew: [{ name: "Dufour", role: "SIC" }] }), fl({ picName: "Other" })];
    const m = mergeCrew(all, [personKey("dufour"), personKey("Maxime Dufour")], "Maxime Dufour");
    expect(m.changed).toHaveLength(3);
    expect(m.signed).toBe(1);
    const s = m.changed.find((f) => f.id === signed.id)!;
    expect(canonicalFlightContent(s)).toBe(canonicalFlightContent(signed));
    const after = all.map((f) => m.changed.find((c) => c.id === f.id) ?? f);
    const st = crewStats(after, ME);
    expect(st.map((x) => [x.name, x.flights])).toEqual([["Maxime Dufour", 4], ["Other", 1]]);
    // merged again under another name: the signed flight follows, still valid
    const again = mergeCrew(after, [personKey("Maxime Dufour")], "Max Dufour").changed;
    expect(again).toHaveLength(4);
    expect(crewOf(again.find((f) => f.id === signed.id)!, ME)[0]!.name).toBe("Max Dufour");
    expect(mergeCrew(all, [personKey("dufour")], "  ").changed).toEqual([]);
  });
});
