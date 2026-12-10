import { describe, expect, it } from "vitest";
import { evaluateJob, buildProfile, countryFrom, regionOf, authorityOf, detectAircraft, detectPosition, extractRequirements, extractSalary, isPilotJob, matchJob, toJob, toText, type Job, type PilotProfile } from "../src";

// Synthetic ads written for the tests (no real posting text is stored anywhere).
const ADS = {
  globalFO: { title: "First Officer Bombardier Global Express", text: "• EASA ATPL licence\n• Type Rating: Bombardier Global Express\n• Minimum 2,000 total flight hours, including 1,000 on jet aircraft\n• English ICAO level 5" },
  a320Cpt: { title: "Captain A320 – Paris base", text: "Requirements: valid EASA ATPL, 4000 hours total of which 1500 hrs PIC on jet. A320 type rating required. Salary: €9,500 – €11,000 per month gross." },
  cadet: { title: "Cadet Pilot Programme 2026", text: "Frozen ATPL or CPL/IR with MCC. 200h minimum. Type rating sponsored by the company." },
  de: { title: "Captain (m/w/d) Cessna Citation Longitude", text: "Ihr Profil: gültige EASA ATPL, mindestens 3.000 Flugstunden, davon 500 Stunden PIC. Gehalt: 7.500 EUR brutto pro Monat." },
};

describe("extraction", () => {
  it("recognises pilot jobs and positions", () => {
    expect(isPilotJob("First Officer Bombardier Global Express")).toBe(true);
    expect(isPilotJob("Cabin Crew Member")).toBe(false);
    expect(isPilotJob("Pilot Recruitment Coordinator")).toBe(false);
    expect(detectPosition("Captain A320")).toBe("CPT");
    expect(detectPosition("Boeing 787 First Officer")).toBe("FO");
    expect(detectPosition("Cadet Pilot Programme")).toBe("CADET");
    expect(detectPosition("Kapitän (m/w/d) Phenom 300")).toBe("CPT");
  });
  it("maps aircraft names to ICAO designators", () => {
    expect(detectAircraft("Bombardier Global Express")).toContain("GLEX");
    expect(detectAircraft("Cessna Citation Latitude")).toEqual(["C68A"]);
    expect(detectAircraft("Captain A320 family")).toContain("A320");
    expect(detectAircraft("Boeing 787 First Officer")).toContain("B789");
    expect(detectAircraft("Pilatus PC-24")).toEqual(["PC24"]);
  });
  it("reads required experience", () => {
    expect(extractRequirements(ADS.globalFO.title, ADS.globalFO.text)).toMatchObject({ licence: "ATPL", authority: "EASA", totalHours: 2000, jetHours: 1000, typeRatingRequired: true, englishLevel: 5 });
    expect(extractRequirements(ADS.a320Cpt.title, ADS.a320Cpt.text)).toMatchObject({ licence: "ATPL", totalHours: 4000, picHours: 1500, typeRatingRequired: true });
    // "Frozen ATPL or CPL/IR": either is accepted, so the minimum is the CPL
    expect(extractRequirements(ADS.cadet.title, ADS.cadet.text)).toMatchObject({ licence: "CPL", licenceAlternatives: ["FATPL", "CPL"], totalHours: 200, typeRatingProvided: true });
    expect(extractRequirements(ADS.cadet.title, ADS.cadet.text).typeRatingRequired).toBeUndefined();
    expect(extractRequirements(ADS.de.title, ADS.de.text)).toMatchObject({ licence: "ATPL", totalHours: 3000, picHours: 500 });
  });
  it("reads salaries in several formats", () => {
    expect(extractSalary(ADS.a320Cpt.text)).toMatchObject({ min: 9500, max: 11000, currency: "EUR", period: "month", annualEur: 123000 });
    expect(extractSalary(ADS.de.text)).toMatchObject({ min: 7500, currency: "EUR", period: "month" });
    expect(extractSalary("Competitive salary of £85k - £95k p.a.")).toMatchObject({ min: 85000, max: 95000, currency: "GBP", period: "year" });
    expect(extractSalary("Minimum 2,000 total flight hours")).toBeUndefined();
    expect(extractSalary("Founded in 2008, 1,500 employees")).toBeUndefined();
  });
  it("cleans HTML", () => {
    expect(toText("<ul><li>ATPL&nbsp;licence</li><li>2,000&amp;nbsp;h</li></ul>")).toBe("• ATPL licence\n• 2,000 h");
  });
});

describe("matching", () => {
  const src = { company: "Test", ats: "recruitee" as const, token: "t", segment: "business" as const, country: "FR" };
  const job = (ad: { title: string; text: string }): Job => toJob({ id: ad.title, company: "Test", title: ad.title, url: "https://example.com", text: ad.text }, src);

  // A Citation Latitude / Global captain-to-be: 3,200 h, 900 PIC, rated on the Latitude
  const flights = [
    { totalMin: 2400 * 60, picMin: 700 * 60, picusMin: 0, multiPilotMin: 2400 * 60, singlePilotMeMin: 0, aircraftTypeIcao: "C68A", isFstd: false },
    { totalMin: 400 * 60, picMin: 200 * 60, picusMin: 0, multiPilotMin: 0, singlePilotMeMin: 400 * 60, aircraftTypeIcao: "BE20", isFstd: false },
  ];
  const opening = [{ totalMin: 400 * 60, picMin: 0, multiPilotMin: 0, singlePilotMeMin: 0, aircraftTypeIcao: "DR40" }];
  const engines: Record<string, string> = { C68A: "jet", BE20: "turboprop", DR40: "piston" };
  const me: PilotProfile = buildProfile(flights, opening, [{ code: "ATPL(A)", kind: "licence", authority: "DGAC France" }, { code: "LPE English 6", kind: "language" }, { code: "TR C680A", kind: "rating" }], (i) => engines[i], () => ["C68A"]);

  it("builds the profile from the logbook", () => {
    expect(me).toMatchObject({ totalMin: 3200 * 60, picMin: 900 * 60, jetMin: 2400 * 60, turbineMin: 2800 * 60, licence: "ATPL", englishLevel: 6 });
    expect(me.ratedTypes).toContain("C68A");
  });
  it("scores a job the pilot fully meets except the type rating", () => {
    const m = matchJob(job(ADS.globalFO), me);
    expect(m.gaps.map((g) => g.code)).toEqual(["typeRating"]);
    expect(m.score).toBeLessThanOrEqual(55); // required TR not held caps the score
    expect(m.met).toEqual(expect.arrayContaining(["licence", "totalHours", "jetHours", "english"]));
  });
  it("ranks a type-rated job above one requiring another rating", () => {
    const lat = job({ title: "First Officer Cessna Citation Latitude", text: "ATPL, 1500 hours total, type rated on Latitude required." });
    expect(matchJob(lat, me).score).toBeGreaterThanOrEqual(90);
    expect(matchJob(lat, me).onType).toBe(true);
    expect(matchJob(lat, me).score).toBeGreaterThan(matchJob(job(ADS.a320Cpt), me).score);
  });
  it("a cadet programme with a sponsored rating is a strong match for an experienced pilot", () => {
    expect(matchJob(job(ADS.cadet), me).score).toBeGreaterThanOrEqual(80);
  });
});

describe("regions", () => {
  it("finds the country and region from feed fields", () => {
    expect(countryFrom(undefined, "Miami, FL, USA")).toBe("US");
    expect(countryFrom("United Kingdom", "Gatwick")).toBe("GB");
    expect(countryFrom("mt", "Saint Julian's")).toBe("MT");
    expect(countryFrom(undefined, "Brussel, Brussels Hoofdstedelijk Gewest, België")).toBe("BE");
    expect(regionOf("MT")).toBe("EU");
    expect(regionOf("GB")).toBe("UK");
    expect(regionOf("AE")).toBe("ME");
    expect(authorityOf("CH")).toBe("EASA");
    expect(authorityOf("US")).toBe("FAA");
  });

  const src = (country: string) => ({ company: "Test", ats: "recruitee" as const, token: "t", segment: "airline" as const, country });
  const ad = { title: "First Officer A320", text: "ATPL, 1500 hours total. Type rating provided." };
  const engines: Record<string, string> = { A320: "jet" };
  const eu = buildProfile([{ totalMin: 3000 * 60, picMin: 0, picusMin: 0, multiPilotMin: 3000 * 60, singlePilotMeMin: 0, aircraftTypeIcao: "A320", isFstd: false }], [], [{ code: "ATPL(A)", kind: "licence", authority: "DGAC France" }], (i) => engines[i], () => []);

  it("an EASA pilot defaults to EU work rights", () => {
    expect(eu.authorities).toEqual(["EASA"]);
    expect(eu.workRegions).toEqual(["EU"]);
  });
  it("caps US jobs for a European pilot without US work rights or FAA licence", () => {
    const fr = matchJob(toJob({ id: "a", company: "T", title: ad.title, url: "u", text: ad.text }, src("FR")), eu);
    const us = matchJob(toJob({ id: "b", company: "T", title: ad.title, url: "u", text: ad.text }, src("US")), eu);
    expect(fr.canWork && fr.licenceValid).toBe(true);
    expect(us.canWork).toBe(false);
    expect(us.licenceValid).toBe(false);
    expect(us.score).toBeLessThanOrEqual(35);
    expect(fr.score).toBeGreaterThan(us.score);
    expect(us.gaps.map((g) => g.code)).toEqual(expect.arrayContaining(["workRights", "licenceAuthority"]));
  });
  it("visa sponsorship lifts the work-rights block, and declared work rights count", () => {
    const sponsored = toJob({ id: "c", company: "T", title: ad.title, url: "u", text: ad.text + " Visa sponsorship is available." }, src("AE"));
    expect(sponsored.requirements.visaSponsored).toBe(true);
    expect(matchJob(sponsored, eu).canWork).toBe(true);
    const withUs = { ...eu, workRegions: ["EU", "US"] as const };
    expect(matchJob(toJob({ id: "d", company: "T", title: ad.title, url: "u", text: ad.text }, src("US")), { ...withUs, workRegions: [...withUs.workRegions] }).canWork).toBe(true);
  });
});

describe("adzuna", () => {
  it("guesses the segment of an offer", async () => {
    const { segmentOf } = await import("../src/adzuna");
    expect(segmentOf("Citation XLS Captain, Part 135 charter")).toBe("business");
    expect(segmentOf("HEMS helicopter pilot")).toBe("helicopter");
    expect(segmentOf("A320 First Officer")).toBe("airline");
    expect(segmentOf("B747 Captain, cargo")).toBe("cargo");
  });
});

describe("instructor posts", () => {
  it("are not a match without an instructor rating", async () => {
    const { matchJob } = await import("../src/match");
    const job = { id: "x", source: "adzuna", company: "Airbus", segment: "other", title: "Pilot Instructor / Examiner A350", position: "FI", aircraft: ["A359"], region: "EU", authority: "EASA", url: "", requirements: {}, fetchedAt: "" } as never;
    const me = { totalMin: 600000, picMin: 300000, multiPilotMin: 500000, multiEngineMin: 500000, turbineMin: 500000, jetMin: 500000, typeMin: {}, ratedTypes: [], authorities: ["EASA"], workRegions: ["EU"] } as never;
    expect(matchJob(job, me).score).toBeLessThanOrEqual(20);
    expect(matchJob(job, { ...(me as object), instructor: true, examiner: true } as never).score).toBeGreaterThan(50);
  });
});

describe("criteria (met / unmet / to verify)", () => {
  const src = { company: "Platoon", ats: "recruitee" as const, token: "t", segment: "business" as const, country: "DE" };
  const pc24 = (text: string) => toJob({ id: "pc24", company: "Platoon", title: "Captain Pilatus PC-24", url: "u", text }, src);
  const ENG: Record<string, string> = { C68A: "jet", PC12: "turboprop", BE20: "turboprop", A320: "jet", C172: "piston" };
  const lic = [{ code: "ATPL(A)", kind: "licence", authority: "LBA" }];
  const fl = (type: string, h: number, x: Record<string, number> = {}) => ({ totalMin: h * 60, picMin: 0, picusMin: 0, multiPilotMin: 0, singlePilotMeMin: 0, aircraftTypeIcao: type, isFstd: false, ...x });
  const pic = (e: ReturnType<typeof evaluateJob>) => e.criteria.find((c) => c.code === "picHours")!;

  it("reads a qualified PIC requirement with its source excerpt", () => {
    for (const text of ["Minimum 300 hours PIC on jet or multi-engine turboprop aircraft.", "• 300 h PIC jet/turboprop multi-engine"]) {
      const r = pc24(text).requirements;
      expect(r.picHours).toBe(300);
      expect(r.picQualifier).toBe("jetOrMeTurboprop");
      expect(r.evidence?.picHours).toContain("300");
    }
  });
  it("PC-24: PICUS and single-engine turboprop PIC do not count, multi-engine turboprop PIC does", () => {
    const job = pc24("ATPL. Minimum 300 hours PIC on jet or multi-engine turboprop aircraft.");
    // 250 h PIC on PC-12 (single engine), 400 h PICUS on A320: not met
    const a = buildProfile([fl("PC12", 250, { picMin: 250 * 60 }), fl("A320", 400, { picusMin: 400 * 60, multiPilotMin: 400 * 60 })], [], lic, (i) => ENG[i], () => []);
    expect(a.picMin).toBe(250 * 60);
    expect(pic(evaluateJob(job, a)).verdict).toBe("unmet");
    // 320 h PIC on a King Air in the ME column: met
    const b = buildProfile([fl("BE20", 320, { picMin: 320 * 60, singlePilotMeMin: 320 * 60 })], [], lic, (i) => ENG[i], () => []);
    expect(pic(evaluateJob(job, b)).verdict).toBe("met");
  });
  it("carry-forwards without type, unknown engines, paper PIC → to verify, never met", () => {
    const job = pc24("Minimum 300 hours PIC on jet or multi-engine turboprop aircraft.");
    const opening = [{ totalMin: 500 * 60, picMin: 400 * 60, multiPilotMin: 0, singlePilotMeMin: 500 * 60 }];
    const p = buildProfile([fl("C68A", 100, { picMin: 100 * 60, multiPilotMin: 100 * 60 })], opening, lic, (i) => ENG[i], () => []);
    expect(pic(evaluateJob(job, p))).toMatchObject({ verdict: "unknown", reason: "unclassified" });
    const plain = buildProfile([], [{ totalMin: 2000 * 60, picMin: 1000 * 60, multiPilotMin: 0, singlePilotMeMin: 0 }], lic, (i) => ENG[i], () => []);
    expect(pic(evaluateJob(pc24("500 hours PIC."), plain))).toMatchObject({ verdict: "unknown", reason: "openingPic" });
  });
  it("preferred requirements are not blockers", () => {
    const job = pc24("2,000 hours total. 500 hours on type would be an advantage.");
    expect(job.requirements.preferred).toEqual(["onTypeHours"]);
    const p = buildProfile([fl("C68A", 2500, { picMin: 0, multiPilotMin: 2500 * 60 })], [], lic, (i) => ENG[i], () => []);
    const e = evaluateJob(job, p);
    expect(e.criteria.find((c) => c.code === "onTypeHours")).toMatchObject({ verdict: "unmet", mandatory: false });
    expect(e.blockers).toHaveLength(0);
  });
  it("work rights: undeclared → to verify; region-wide only for EU/UK/US/CA", () => {
    const p = buildProfile([fl("C68A", 2500)], [], lic, (i) => ENG[i], () => []);
    expect(evaluateJob(pc24("ATPL"), p).criteria.find((c) => c.code === "workRights")).toMatchObject({ verdict: "unknown", reason: "workRightsNotDeclared" });
    const declared = buildProfile([fl("C68A", 2500)], [], lic, (i) => ENG[i], () => [], { workRegions: ["EU", "ME"] });
    expect(evaluateJob(pc24("ATPL"), declared).criteria.find((c) => c.code === "workRights")!.verdict).toBe("met");
    const uae = toJob({ id: "ae", company: "T", title: "Captain A320", url: "u", text: "ATPL" }, { ...src, country: "AE" });
    expect(evaluateJob(uae, declared).criteria.find((c) => c.code === "workRights")).toMatchObject({ verdict: "unknown", reason: "workRightsCountry" });
  });
  it("multi-engine hours are not read as multi-pilot hours", () => {
    expect(pc24("500 hours multi-engine").requirements.multiPilotHours).toBeUndefined();
  });
});

describe("collection", () => {
  const src = { company: "Test", ats: "recruitee" as const, token: "t", segment: "business" as const, country: "FR" };
  it("keeps an unknown publication date unknown, tells a pool from a post, and folds copies", async () => {
    const { foldCopies } = await import("../src/collect");
    const a = toJob({ id: "1", company: "Test", title: "Captain Citation XLS (m/w/d)", url: "u", text: "ATPL" }, src);
    expect(a.postedAt).toBeUndefined();
    expect(a.kind).toBe("position");
    expect(toJob({ id: "p", company: "Test", title: "Pilot talent pool", url: "u", text: "" }, src).kind).toBe("pool");
    const b = toJob({ id: "2", company: "Test", title: "Captain Citation XLS", url: "u2", text: "ATPL", postedAt: "2026-10-01T00:00:00Z" }, src);
    const folded = foldCopies([a, b]);
    expect(folded).toHaveLength(1);
    expect(folded[0]!.variants).toBe(1);
    expect(folded[0]!.id).toBe("2");
  });
  it("flags what it could not read", () => {
    const j = toJob({ id: "3", company: "Test", title: "Pilot", url: "u", text: "You will fly around 450 hours a year." }, src);
    expect(j.ambiguous).toEqual(expect.arrayContaining(["aircraft"]));
  });
});

describe("workload is not a requirement", () => {
  it("does not read flying hours per year as a minimum", () => {
    expect(extractRequirements("Captain", "You will fly around 450 hours a year. Minimum 3000 hours total.").totalHours).toBe(3000);
    expect(extractRequirements("Captain", "Up to 900 h per year").totalHours).toBeUndefined();
  });
});

describe("helicopter offers", () => {
  it("are left out: CPL(H) or a helicopter type in the title, helicopter words in the offer, a helicopter-only employer", async () => {
    const { isHelicopterJob } = await import("../src/extract");
    for (const t of ["Pilote CPL(H) H125", "CPL (H) pilot", "Pilot AW139 offshore", "Commandant de bord EC135 HEMS", "Captain S-92", "Pilote Écureuil AS350", "Helicopter Pilot", "Pilote hélicoptère", "First Officer H145 / H160", "Bell 412 Captain", "Pilote R44"])
      expect(isHelicopterJob(t), t).toBe(true);
    expect(isHelicopterJob("Captain", "Flying the H145 for our HEMS base")).toBe(true);
    expect(isHelicopterJob("Pilot", "SAR missions", true)).toBe(true);
  });
  it("keep aeroplane offers", async () => {
    const { isHelicopterJob } = await import("../src/extract");
    for (const t of ["First Officer A320", "Captain Citation XLS", "Pilote CPL(A) ATR 72", "Type rated Captain B737", "Commandant de bord Falcon 7X"])
      expect(isHelicopterJob(t, "Join our airline fleet of A320 aircraft"), t).toBe(false);
    expect(isHelicopterJob("Pilot", "Dash 8 water bomber, base shared with helicopters", true)).toBe(false);
  });
});

describe("helicopter filter: review fixes", () => {
  it("keeps aeroplane offers whose text merely looks like a helicopter type", async () => {
    const { isHelicopterJob } = await import("../src/extract");
    const keep: [string, string][] = [
      ["Captain Learjet 45", "Must qualify as 135 PIC"], ["First Officer – Boeing 737", "as 350 hours"], ["PC-12 Pilot", "Operate as 135 single pilot IFR"],
      ["First Officer E175", "serve as 175 First Officer"], ["Pilot", "24 h 120 km"], ["Captain Saab 340", "The company also operates helicopters"],
      ["First Officer", "Based at Sikorsky Memorial Airport, Hawker 800"], ["Fixed Wing / Rotary Wing Flight Instructor", ""], ["Fixed-Wing Air Ambulance Captain (HEMS)", ""],
      ["Captain – Dauphin, MB base", "King Air 200"],
    ];
    for (const [t, x] of keep) expect(isHelicopterJob(t, x), t).toBe(false);
    for (const t of ["Helikopter-Pilot", "Rotary Captain", "B412 HEMS Co-pilot, Ibiza", "AS355/G2 Flight Instructor/Multirole Pilot – Spain", "Contract Helicopter Pilot – CASA IFR & NVIS"])
      expect(isHelicopterJob(t), t).toBe(true);
  });
});

describe("isoDate", () => {
  it("turns ATS dates into ISO 8601 that every browser reads", async () => {
    const { isoDate } = await import("../src/collect");
    expect(isoDate("2026-11-20 10:18:37 UTC")).toBe("2026-11-20T10:18:37.000Z");
    expect(isoDate("2026-02-12T15:24:12+01:00")).toBe("2026-02-12T14:24:12.000Z");
    expect(isoDate("2026-03-01")).toBe("2026-03-01");
    expect(isoDate("not a date")).toBeUndefined();
    expect(isoDate(undefined)).toBeUndefined();
  });
});
