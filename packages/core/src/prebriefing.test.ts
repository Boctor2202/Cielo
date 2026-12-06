import { describe, expect, it } from "vitest";
import { legNotams, notamWindow, suggestAlternates, upcomingRotations } from "./prebriefing";
import type { Notam } from "./notam";
import type { RosterEvent } from "./types";

const ev = (id: string, o: Partial<RosterEvent>): RosterEvent =>
  ({ id, pilotId: "p", kind: "FLIGHT", startUtc: "", endUtc: "", createdAt: "", updatedAt: "", ...o }) as RosterEvent;

describe("upcomingRotations", () => {
  const events = [
    ev("a", { depIcao: "LFPB", arrIcao: "LSGG", startUtc: "2026-12-07T06:30:00Z", endUtc: "2026-12-07T07:35:00Z", reportUtc: "2026-12-07T05:30:00Z", flightNumber: "DM6926" }),
    ev("b", { depIcao: "LSGG", arrIcao: "LFMN", startUtc: "2026-12-07T08:25:00Z", endUtc: "2026-12-07T09:30:00Z" }),
    ev("c", { depIcao: "LFMN", arrIcao: "LFPB", startUtc: "2026-12-07T11:05:00Z", endUtc: "2026-12-07T12:35:00Z", debriefUtc: "2026-12-07T13:05:00Z" }),
    ev("d", { depIcao: "LFPB", arrIcao: "EGLL", startUtc: "2026-12-09T09:00:00Z", endUtc: "2026-12-09T10:10:00Z" }),
    ev("opt", { depIcao: "LFPB", arrIcao: "LIRF", startUtc: "2026-12-11T09:00:00Z", endUtc: "2026-12-11T11:10:00Z", tentative: true }),
    ev("past", { depIcao: "LFPB", arrIcao: "LFMN", startUtc: "2026-12-01T09:00:00Z", endUtc: "2026-12-01T10:30:00Z" }),
  ];

  it("groups the legs of each duty, soonest first, with the duty limits", () => {
    const r = upcomingRotations(events, "2026-12-06T18:00:00Z");
    expect(r).toHaveLength(2);
    expect(r[0]!.legs.map((l) => `${l.dep}-${l.arr}`)).toEqual(["LFPB-LSGG", "LSGG-LFMN", "LFMN-LFPB"]);
    expect(r[0]).toMatchObject({ reportUtc: "2026-12-07T05:30:00Z", releaseUtc: "2026-12-07T13:05:00Z", reportKnown: true, releaseKnown: true });
    expect(r[0]!.analysis?.maxFdpMin).toBeGreaterThan(0);
    expect(r[1]!.legs[0]!.arr).toBe("EGLL");
  });

  it("keeps a rotation under way until its release", () => {
    expect(upcomingRotations(events, "2026-12-07T10:00:00Z")[0]!.id).toBe("duty-a");
    expect(upcomingRotations(events, "2026-12-07T13:10:00Z")[0]!.legs[0]!.arr).toBe("EGLL");
  });
});

describe("suggestAlternates", () => {
  const gva = { icao: "LSGG", name: "Geneva", lat: 46.238, lon: 6.109, size: 3, runwayFt: 12795 };
  const sites = [
    gva,
    { icao: "LFLL", name: "Lyon", lat: 45.726, lon: 5.091, size: 3, runwayFt: 13123 },
    { icao: "LSZH", name: "Zurich", lat: 47.465, lon: 8.549, size: 3, runwayFt: 12139 },
    { icao: "LFLB", name: "Chambéry", lat: 45.639, lon: 5.88, size: 2, runwayFt: 6627 },
    { icao: "LFLP", name: "Annecy", lat: 45.929, lon: 6.099, size: 2, runwayFt: 5348 },
    { icao: "LFLS", name: "Grenoble", lat: 45.363, lon: 5.329, size: 2, runwayFt: 10007 },
    { icao: "LSMP", name: "Payerne Air Base", lat: 46.843, lon: 6.915, size: 2, runwayFt: 9300 },
  ];
  it("keeps nearby airports with a long enough runway, nearest first", () => {
    expect(suggestAlternates(gva, sites).map((s) => s.icao)).toEqual(["LFLL", "LFLS", "LSZH"]);
    expect(suggestAlternates(gva, sites, { minRunwayFt: 5000 }).map((s) => s.icao)).toEqual(["LFLP", "LFLB", "LFLL", "LFLS"]);
  });
});

describe("legNotams", () => {
  const leg = { stdUtc: "2026-12-07T06:30:00Z", staUtc: "2026-12-07T07:35:00Z" };
  const n = (id: string, role: Notam["role"], start: string, end: string | null, code23 = "OB"): Notam => ({
    id,
    ref: id,
    type: "N",
    location: "X",
    section: "AD",
    role,
    q: { fir: "", code23, code45: "LC", traffic: "", purpose: "", scope: "", lower: 0, upper: 999 },
    start,
    end,
    estimated: false,
    text: "",
  });
  it("keeps what is in force when the leg uses each place", () => {
    expect(notamWindow("alt", leg)).toEqual(["2026-12-07T07:35:00Z", "2026-12-07T10:35:00.000Z"]);
    const r = legNotams(
      [
        n("dep-on", "dep", "2026-12-07T06:00:00Z", "2026-12-07T10:00:00Z"),
        n("dep-later", "dep", "2026-12-07T12:00:00Z", "2026-12-07T13:00:00Z"),
        n("dest-rwy", "dest", "2026-12-07T07:00:00Z", null, "MR"),
        n("dest-crane", "dest", "2026-12-01T00:00:00Z", null),
        n("alt-on", "alt", "2026-12-07T09:00:00Z", "2026-12-07T09:30:00Z"),
      ],
      leg,
    );
    expect(r.dep.relevant.map((x) => x.id)).toEqual(["dep-on"]);
    expect(r.dep.other.map((x) => x.id)).toEqual(["dep-later"]);
    expect(r.dest.relevant.map((x) => x.id)).toEqual(["dest-rwy", "dest-crane"]);
    expect(r.alt.relevant.map((x) => x.id)).toEqual(["alt-on"]);
  });
});
