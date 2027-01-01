import { describe, expect, it } from "vitest";
import { aircraftNames, ageDays, decisiveLine, extractRequirements, fitOf, groupSimilar, jobText, matchesSearch, matchJob, NO_FILTERS, passes, placeOf, readSaved, salaryRange, sortRows, toggleSaved, toRows, type Job, type JobTextKey, type PilotProfile, type Wording } from "../src";

const me: PilotProfile = { totalMin: 3000 * 60, picMin: 900 * 60, multiPilotMin: 2500 * 60, multiEngineMin: 2500 * 60, turbineMin: 2500 * 60, jetMin: 2500 * 60, typeMin: { A320: 1500 * 60 }, ratedTypes: ["A320"], authorities: ["EASA"], workRegions: ["EU"], licence: "ATPL" };
const job = (x: Partial<Job> = {}): Job => ({ id: "1", source: "lever", company: "Example Air", segment: "airline", title: "Captain A320", position: "CPT", aircraft: ["A320", "A319"], location: "Paris", country: "FR", region: "EU", authority: "EASA", url: "https://example.com", requirements: {}, fetchedAt: "2027-01-01T00:00:00Z", ...x });
const fit = (x: Partial<Job>, p = me) => fitOf(matchJob(job(x), p));
const w: Wording = { t: (k, v) => jobText(k, "en", v), nf: String, country: (c) => ({ FR: "France", US: "United States", NL: "Netherlands" })[c] ?? c };
const rows = (jobs: Job[]) => sortRows(toRows(jobs.map((j) => ({ job: j, match: matchJob(j, me) }))), "match");

describe("the verdict", () => {
  it("says met only when the ad states something and the logbook meets it", () => {
    expect(fit({ requirements: { totalHours: 2500 } })).toBe("ready");
    expect(fit({})).toBe("silent");
    // a licence alone says nothing about the experience
    expect(fit({ requirements: { licence: "ATPL" } })).toBe("silent");
  });
  it("is close within a quarter of the hours, far beyond", () => {
    expect(fit({ requirements: { totalHours: 3500 } })).toBe("close");
    expect(fit({ requirements: { totalHours: 6000 } })).toBe("far");
    expect(fit({ requirements: { totalHours: 6000, preferred: ["totalHours"] } })).not.toBe("far");
  });
  it("is never met without the licence on file, the region or the licence regime", () => {
    expect(fit({ requirements: { licence: "ATPL" } }, { ...me, licence: undefined })).toBe("check");
    expect(fit({ requirements: { totalHours: 1000 }, region: "US", country: "US", authority: "FAA" })).toBe("away");
    expect(fit({ requirements: { totalHours: 1000 }, region: "AFRICA", country: "ZA", authority: "LOCAL" })).toBe("away");
  });
  it("needs the rating for an instructor post", () => expect(fit({ title: "Flight Instructor", position: "FI" })).toBe("far"));
});

describe("the one line", () => {
  const line = (x: Partial<Job>) => decisiveLine(rows([job(x)])[0]!, w);
  it("names the widest gap", () => expect(line({ requirements: { totalHours: 3500, picHours: 3000 } })).toBe("PIC hours: 2100 h short"));
  it("names the licence and the region", () => {
    expect(line({ region: "US", country: "US", authority: "FAA" })).toBe("FAA licence needed");
    expect(line({ region: "AFRICA", country: "ZA", authority: "LOCAL" })).toBe("Outside your regions: Africa");
  });
  it("names the aircraft of a rating, not its codes", () => expect(line({ aircraft: ["B737", "B738"], requirements: { typeRatingRequired: true } })).toBe("Required: Type rating Boeing 737"));
});

describe("the list", () => {
  it("puts reachable offers before those of another region", () => {
    const r = rows([job({ id: "us", region: "US", country: "US", authority: "FAA" }), job({ id: "far", requirements: { totalHours: 9000 } }), job({ id: "ok", requirements: { totalHours: 1000 } })]);
    expect(r.map((x) => x.job.id)).toEqual(["ok", "far", "us"]);
    expect(r.map((x) => x.section)).toEqual(["top", "gap", "away"]);
  });
  it("groups one employer's ads for the same post, not different posts", () => {
    const g = groupSimilar(rows([job({ id: "a", company: "Emirates" }), job({ id: "b", company: "Emirates Airline", title: "Direct Entry Captain" }), job({ id: "c", company: "Emirates", position: "FO" })]));
    expect(g).toHaveLength(2);
    expect(g.map((x) => x.similar.length).sort()).toEqual([0, 1]);
    // no aircraft: only the same words
    expect(groupSimilar(rows([job({ id: "a", aircraft: [] }), job({ id: "b", aircraft: [], title: "Captain, freight" })]))).toHaveLength(2);
  });
  it("searches the employer, the place and the aircraft, accents apart", () => {
    const j = job({ location: "Genève", aircraft: ["C68A"] });
    expect(matchesSearch(j, "latitude geneve")).toBe(true);
    expect(matchesSearch(j, "suisse", "Suisse")).toBe(true);
    expect(matchesSearch(j, "A320 londres")).toBe(false);
  });
  it("filters together, and leaves one out to count it", () => {
    const r = { job: job(), match: matchJob(job(), me) };
    expect(passes(r, { ...NO_FILTERS, positions: ["FO"] })).toBe(false);
    expect(passes(r, { ...NO_FILTERS, positions: ["FO"] }, "", "positions")).toBe(true);
    expect(passes(r, { ...NO_FILTERS, salary: true })).toBe(false);
  });
});

describe("the facts", () => {
  it("does not require a rating when the ad takes pilots without one", () => {
    expect(extractRequirements("Copilot 737, type rated - no type rated", "").typeRatingRequired).toBeUndefined();
    expect(extractRequirements("Copilot 737, type rated", "").typeRatingRequired).toBe(true);
  });
  it("writes the aircraft, salary, place and age", () => {
    expect(aircraftNames(["A320", "A319", "A20N", "XXXX"])).toEqual(["A320", "XXXX"]);
    expect(salaryRange({ min: 81360, max: 81360, currency: "USD", period: "year" }, "en-US")).toBe("$81,360");
    expect(salaryRange({ min: 1, max: 2000, currency: "EUR", period: "month" }, "en-US")).toBe("€1 – €2,000");
    expect(placeOf(job({ location: "US", country: "US" }), w)).toBe("United States");
    expect(placeOf(job({ location: "Nederland", country: "NL", source: "adzuna" }), w)).toBe("Netherlands");
    expect(placeOf(job({ location: "Calgary, Calgary region", country: undefined }), w)).toBe("Calgary");
    expect(ageDays(job({ postedAt: "2026-12-30T10:00:00Z" }), Date.parse("2027-01-01T12:00:00Z"))).toBe(2);
    expect(ageDays(job())).toBeNull();
  });
  it("keeps a saved offer with its content, and survives a damaged store", () => {
    const s = toggleSaved({}, job());
    expect(s["1"]?.title).toBe("Captain A320");
    expect(toggleSaved(s, job())).toEqual({});
    expect(readSaved("{oops")).toEqual({});
    expect(readSaved("[]")).toEqual({});
  });
  it("has every text in four languages, with the same variables", () => {
    for (const k of ["line.hours", "line.region", "filters.apply", "similar", "work.line"] as JobTextKey[])
      for (const l of ["en", "fr", "de", "es"]) expect(jobText(k, l)).toMatch(/\{\w+\}/);
    expect(jobText("count", "fr", { n: 1 })).toBe("1 offre");
    expect(jobText("count", "pt", { n: 2 })).toBe("2 offers");
  });
});
