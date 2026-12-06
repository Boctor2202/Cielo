import { describe, expect, it } from "vitest";
import {
  fromSofiaRoutePib,
  notamGeometry,
  notamImportance,
  notamLevels,
  notamOverlaps,
  notamScheduleText,
  notamSpan,
  notamTiming,
  parseNotamCoord,
  sortNotams,
  type Notam,
} from "./notam";
import { notamSummary } from "./notamSummary";

const base: Notam = {
  id: "1",
  ref: "A0001/26",
  type: "N",
  location: "LFPB",
  section: "AD",
  role: "dep",
  q: { fir: "LFFF", code23: "OB", code45: "CE", traffic: "IV", purpose: "M", scope: "A", lower: 0, upper: 999 },
  coordinates: "4858N00226E",
  radiusNm: 5,
  start: "2026-12-01T00:00:00Z",
  end: "2026-12-31T23:59:00Z",
  estimated: false,
  text: "",
};
const n = (o: Partial<Notam>): Notam => ({ ...base, ...o, q: { ...base.q, ...(o.q ?? {}) } });

describe("coordinates", () => {
  it("reads the formats seen in item E and the Q-line", () => {
    expect(parseNotamCoord("485910N 0022716E")).toEqual({ lat: 48.986111, lon: 2.454444 });
    expect(parseNotamCoord("461351N0060546E")).toEqual({ lat: 46.230833, lon: 6.096111 });
    expect(parseNotamCoord("4858N00226E")).toEqual({ lat: 48.966667, lon: 2.433333 });
    expect(parseNotamCoord("512807N 0002357W")!.lon).toBeCloseTo(-0.399167, 5);
    expect(parseNotamCoord("485929.969N 0015742.465E")!.lat).toBeCloseTo(48.991658, 5);
    expect(parseNotamCoord("463530 N0044233E")).toEqual({ lat: 46.591667, lon: 4.709167 });
    expect(parseNotamCoord("RWY 04L/22R CLSD")).toBeUndefined();
  });
});

describe("geometry", () => {
  it("places a crane with its height and elevation", () => {
    const g = notamGeometry(
      n({ text: "TOWER CRANE OPR NEAR 'PARIS LE BOURGET' AERODROME - RDL 027/1.13NM LFPB ARP :\n- PSN : 485910N 0022716E\n- HEIGHT : 113FT\n- ELEVATION : 277FT\n- LIGHTING : DAY AND NIGHT." }),
    );
    expect(g.source).toBe("text");
    expect(g.shapes).toEqual([{ kind: "point", point: { lat: 48.986111, lon: 2.454444, heightFt: 113, elevationFt: 277 } }]);
  });

  it("reads AGL after an elevation, and feet after metres", () => {
    const a = notamGeometry(n({ text: "2 WINDMILLS PSN 1NM S KLEVE, 514440N0060642E. ELEV 938FT/806FT  AGL. DAY AND NIGHT MARKED." }));
    expect(a.shapes[0]).toMatchObject({ point: { heightFt: 806, elevationFt: 938 } });
    const b = notamGeometry(n({ text: "CRANE MARKED, LGTD, 461116N0060747E, 108.7M / 356.8FT AGL, 1716.9FT AMSL" }));
    expect(b.shapes[0]).toMatchObject({ point: { heightFt: 357, elevationFt: 1717 } });
  });

  it("draws a circle centred on the position", () => {
    const g = notamGeometry(n({ section: "WAR", text: "SEARCHLIGHT DISPLAY WI 0.5NM RADIUS OF 512846N 0001745W (KEW)." }));
    expect(g.shapes).toEqual([{ kind: "circle", center: { lat: 51.479444, lon: -0.295833 }, radiusNm: 0.5 }]);
    const m = notamGeometry(n({ text: "HEAVY HEL AERIAL WORK:\nPSN: 500M RADIUS CENTRED ON 454834N 0061402E" }));
    expect(m.shapes[0]).toMatchObject({ kind: "circle", radiusNm: 0.27 });
  });

  it("takes the position before when the circle is centred 'on PSN'", () => {
    const g = notamGeometry(n({ text: "PJE AND WINGSUITS ACTIVITIES WI 'MORZINE' AREA:\n- PSN: 461043N 0064212E\n- LATERAL LIMIT: 03NM RADIUS CIRCLE CENTRED ON PSN" }));
    expect(g.shapes).toEqual([{ kind: "circle", center: { lat: 46.178611, lon: 6.703333 }, radiusNm: 3 }]);
  });

  it("closes an area bounded by points", () => {
    const g = notamGeometry(
      n({ text: "UAS OPR WI AREA BOUNDED BY:\n513047N 0003007W - 513046N 0002940W - 513034N 0002936W -\n513032N 0003008W - 513047N 0003007W (IVER). MAX HGT 260FT AGL." }),
    );
    expect(g.shapes).toHaveLength(1);
    expect(g.shapes[0]).toMatchObject({ kind: "polygon" });
    expect((g.shapes[0] as { points: unknown[] }).points).toHaveLength(4);
  });

  it("falls back to the Q-line circle for airspace NOTAMs only", () => {
    const war = notamGeometry(n({ section: "WAR", q: { ...base.q, code23: "RT", code45: "CA" }, coordinates: "4831N00208E", radiusNm: 2, text: "SAME AS LF-R84B" }));
    expect(war.source).toBe("qline");
    expect(war.shapes[0]).toMatchObject({ kind: "circle", radiusNm: 2 });
    const ad = notamGeometry(n({ q: { ...base.q, code23: "MX", code45: "LC" }, text: "TWY B CLSD" }));
    expect(ad.shapes).toEqual([]);
  });
});

describe("timing", () => {
  const now = Date.parse("2026-12-06T12:00:00Z");
  it("tells when it starts and ends", () => {
    expect(notamTiming(n({ start: "2026-12-06T15:00:00Z", end: "2026-12-08T12:00:00Z" }), now)).toEqual({
      status: "upcoming",
      startsInMin: 180,
      endsInMin: 2880,
      permanent: false,
      estimated: false,
      scheduled: false,
    });
    expect(notamTiming(n({ end: null }), now)).toMatchObject({ status: "active", permanent: true });
    expect(notamTiming(n({ end: "2026-12-05T00:00:00Z" }), now).status).toBe("expired");
    expect(notamTiming(n({ estimated: true, schedule: "DAILY 0600-1600" }), now)).toMatchObject({ estimated: true, scheduled: true });
  });

  it("checks overlap with a flight window", () => {
    expect(notamOverlaps(n({ start: "2026-12-07T10:00:00Z", end: "2026-12-07T11:00:00Z" }), "2026-12-07T09:00:00Z", "2026-12-07T10:30:00Z")).toBe(true);
    expect(notamOverlaps(n({ start: "2026-12-07T10:00:00Z", end: "2026-12-07T11:00:00Z" }), "2026-12-07T11:30:00Z", "2026-12-07T12:30:00Z")).toBe(false);
    expect(notamOverlaps(n({ end: null }), "2030-01-01T00:00:00Z", "2030-01-01T01:00:00Z")).toBe(true);
  });

  it("writes durations and schedules for pilots", () => {
    expect(notamSpan(45, "fr")).toBe("45 min");
    expect(notamSpan(150, "fr")).toBe("2 h 30");
    expect(notamSpan(26 * 60, "fr")).toBe("26 h");
    expect(notamSpan(3 * 24 * 60 + 4 * 60, "fr")).toBe("3 j 4 h");
    expect(notamScheduleText("DAILY 2300-0530", "fr")).toBe("tous les jours 23:00–05:30 UTC");
    expect(notamScheduleText("MON-THU 1600-0500, FRI 1600-2359, SAT-SUN H24", "fr")).toBe("lun–jeu 16:00–05:00, ven 16:00–23:59, sam–dim H24 UTC");
    expect(notamScheduleText("SR-SS", "en")).toBe("day (sunrise–sunset)");
  });

  it("writes vertical limits", () => {
    expect(notamLevels(n({ q: { ...base.q, lower: 0, upper: 95 } }))).toBe("SFC – FL095");
    expect(notamLevels(n({ lowerLimit: "GND", upperLimit: "400FT AGL" }))).toBe("GND – 400FT AGL");
    expect(notamLevels(n({}))).toBeUndefined();
  });
});

describe("importance", () => {
  it("puts closures first and information last", () => {
    const rwy = n({ ref: "A1", q: { ...base.q, code23: "MR", code45: "LC" }, text: "RWY 04L/22R CLSD" });
    const ils = n({ ref: "A2", q: { ...base.q, code23: "IC", code45: "AS" }, text: "ILS RWY 27 U/S" });
    const crane = n({ ref: "A3", q: { ...base.q, code23: "OB", code45: "CE" } });
    const info = n({ ref: "A4", q: { ...base.q, code23: "XX", code45: "XX" } });
    const area = n({ ref: "A5", q: { ...base.q, code23: "RT", code45: "CA" } });
    expect(notamImportance(rwy)).toBe("critical");
    expect(notamImportance(ils)).toBe("critical");
    expect(notamImportance(crane)).toBe("high");
    expect(notamImportance(area)).toBe("normal");
    expect(notamImportance(info)).toBe("low");
    expect(notamImportance(n({ q: { ...base.q, code23: "PI", code45: "TT" }, text: "TRIGGER NOTAM - AIP SUP 088/25" }))).toBe("low");
    expect(sortNotams([info, area, crane, rwy, ils]).map((x) => x.ref)).toEqual(["A1", "A2", "A3", "A5", "A4"]);
  });

  it("weighs a NOTAM by where it applies", () => {
    const q = (code23: string, code45: string) => ({ ...base.q, code23, code45 });
    const near = "GRUE A TOUR ERIGEE PROCHE AERODROME - RDL 027/1.13NM ARP LFPB : - PSN : 485910N 0022716E - HAUTEUR : 113FT";
    const far = "GRUE A TOUR SOUS ITINERAIRE HELICOPTERE - RDL 164/4.06NM ARP LFPB : - PSN : 485910N 0022716E - HAUTEUR : 178FT";
    // obstacles: close to the aerodrome, far from it, en route
    expect(notamImportance(n({ role: "dep", q: q("OB", "CE"), text: near }))).toBe("high");
    expect(notamImportance(n({ role: "dep", q: q("OB", "CE"), text: far }))).toBe("normal");
    expect(notamImportance(n({ role: "enroute", q: q("OB", "CE"), text: near }))).toBe("low");
    expect(notamImportance(n({ role: "enroute", q: q("OL", "AS"), text: "OBST LGT U/S" }))).toBe("low");
    // another aerodrome's runway closed en route matters little, a GNSS outage a lot
    expect(notamImportance(n({ role: "enroute", q: q("MR", "LC"), text: "RWY 07/25 CLSD" }))).toBe("low");
    expect(notamImportance(n({ role: "enroute", q: q("GW", "XX"), text: "GNSS JAMMING REPORTED" }))).toBe("high");
    // the ILS itself out is critical, its DME or marker important, a taxiway closed to note
    expect(notamImportance(n({ role: "dest", q: q("IL", "AS"), text: "LOC RWY 34L U/S" }))).toBe("critical");
    expect(notamImportance(n({ role: "dest", q: q("ID", "AS"), text: "DME ILS RWY 34L U/S" }))).toBe("high");
    expect(notamImportance(n({ role: "alt", q: q("MX", "LC"), text: "TWY ZS CLSD" }))).toBe("normal");
    expect(notamImportance(n({ role: "dep", q: q("PD", "AU"), text: "SUSPENSION DES PROCEDURES ARRIVEE QFU 25" }))).toBe("critical");
    expect(notamImportance(n({ role: "alt", q: q("NT", "AS"), text: "VORTAC PNZ U/S" }))).toBe("normal");
  });
});

describe("SIA bulletin", () => {
  const notam = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    series: "A",
    number: 6416,
    year: 26,
    type: "R",
    referredSeries: "A",
    referredNumber: 6381,
    referredYear: 26,
    pibSection: "AD",
    qLine: base.q,
    coordinates: "4858N00226E",
    radius: 5,
    itemA: "LFPB",
    startValidity: "2026-10-01T11:53:00Z",
    endValidity: "PERM",
    estimation: "EST",
    itemE: "SID RWY25 MODIFIED",
    multiLanguage: { itemE: "SID PISTE 25 MODIFIEE" },
    ...extra,
  });

  it("flattens departure, destination, alternates and FIR sections", () => {
    const b = fromSofiaRoutePib({
      pibUid: "LFYN1",
      issued: "2026-12-06T12:55:00.000Z",
      listnotams: {
        ADDep: { code: "LFPB", name: "PARIS LE BOURGET", procedures: [notam("1")], obstacles: [] },
        ADDes: { code: "LSGG", name: "GENEVA", obstacles: [notam("2", { itemA: "LSGG", pibSection: "AD" })] },
        ADDeg: [{ code: "LFLL", name: "LYON SAINT EXUPERY", aire_mouvement: [notam("3", { itemA: "LFLL" })] }],
        ADSur: [],
        FIR: {
          avertissements_navigation: [
            { code23: "WU", sortedNotamsByImpactedAerodromes: [{ code: "LFFF", name: "FIR PARIS", notam: [], sortedNotamsByPurpose: [{ purpose: "BO", notam: [notam("4", { pibSection: "WAR", itemA: "LFFF" }), notam("1")] }] }] },
          ],
        },
        Other: [],
      },
    });
    expect(b.pibUid).toBe("LFYN1");
    expect(b.aerodromes).toEqual([
      { icao: "LFPB", name: "PARIS LE BOURGET", role: "dep" },
      { icao: "LSGG", name: "GENEVA", role: "dest" },
      { icao: "LFLL", name: "LYON SAINT EXUPERY", role: "alt" },
    ]);
    expect(b.notams.map((x) => [x.id, x.role, x.category, x.section])).toEqual([
      ["1", "dep", "procedures", "AD"],
      ["2", "dest", "obstacles", "AD"],
      ["3", "alt", "aire_mouvement", "AD"],
      ["4", "enroute", "avertissements_navigation", "WAR"],
    ]);
    const first = b.notams[0]!;
    expect(first).toMatchObject({ ref: "A6416/26", type: "R", replaces: "A6381/26", end: null, estimated: true, text: "SID RWY25 MODIFIED", textFr: "SID PISTE 25 MODIFIEE" });
  });
});

describe("summary", () => {
  const q = (code23: string, code45: string) => ({ ...base.q, code23, code45 });
  it("writes a short title in the pilot's language", async () => {
    const { notamSummary, notamTopic } = await import("./notamSummary");
    expect(notamSummary(n({ q: q("MR", "LC"), text: "RWY 07/25 CLOSED. RWY AVBL 3 HOURS PN." }), "fr")).toBe("Piste 07/25 fermée");
    expect(notamSummary(n({ q: q("MR", "LC"), text: "RWY 07/25 CLOSED." }), "en")).toBe("Runway 07/25 closed");
    expect(notamSummary(n({ q: q("ID", "AS"), text: "DME 'IFSW' ASSOCIATED WITH ILS RWY 34L UNSERVICEABLE" }), "fr")).toBe("DME de l'ILS RWY 34L hors service");
    expect(notamSummary(n({ q: q("PD", "AU"), text: "SUSPENSION DES PROCEDURES ARRIVEE : QFU 25 : ILS" }), "fr")).toBe("Arrivée (STAR) RWY 25 non disponible");
    expect(notamSummary(n({ q: q("MD", "CH"), text: "DISTANCES DECLAREES PISTE 21: TODA 2130M" }), "fr")).toBe("Distances déclarées RWY 21 modifiées");
    expect(notamSummary(n({ q: q("SF", "AH"), text: "AFIS HOURS OF SERVICE CHANGED" }), "fr")).toBe("AFIS : horaires modifiés");
    expect(notamSummary(n({ q: q("FA", "HX"), text: "CONCENTRATION OF BIRDS" }), "en")).toBe("Bird concentration");
    expect(notamSummary(n({ q: q("OB", "CE"), coordinates: undefined, text: "NEW OBSTACLE CRANE ERECTED PSN 414733.8N 0121536.8E MAX ELEVATION AGL 52.4/172FT MAX ELEVATION AMSL 53.9M/177FT" }), "fr")).toBe("Grue · 172 ft sol · 177 ft alt.");
    // vague condition: the text says it better
    expect(notamSummary(n({ q: q("MR", "LT"), text: "RWY EXIT X3 CLSD ON RWY 08/26" }), "en")).toBe("RWY EXIT X3 CLSD ON RWY 08/26");
    expect(notamSummary(n({ q: q("FA", "XX"), text: "OPERATIONAL TRIAL: CRITERIA FOR RUNWAY SELECTION. REF AIP AD 2" }), "en")).toBe("OPERATIONAL TRIAL: CRITERIA FOR RUNWAY SELECTION");
    expect(notamTopic(n({ q: q("OB", "CE") }))).toBe("obstacle");
    expect(notamTopic(n({ q: q("IL", "AS") }))).toBe("approach");
  });
  it("names the kind of an instrument approach from the text", () => {
    const n = { q: { code23: "PI", code45: "XX" }, text: "'RNP RWY 25' APCH PROC SUSPENDED." } as unknown as Notam;
    const u = { ...n, q: { ...n.q, code45: "AU" } } as Notam;
    expect(notamSummary(u, "en")).toBe("RNP approach RWY 25 not available");
    expect(notamSummary(u, "fr")).toMatch(/^Approche RNP RWY 25 /);
  });
});
