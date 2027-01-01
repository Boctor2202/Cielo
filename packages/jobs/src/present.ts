import type { CriterionResult, Evaluation } from "./evaluate";
import type { Match } from "./match";
import type { RegionId } from "./regions";
import type { Job, Position, Salary } from "./types";
import { typeInfo } from "./aircraft";

/**
 * How the offers are shown, shared by the site and the app: one plain verdict per offer, the one fact that decides it,
 * similar ads put together, search, and the order « For you ». No text here (see text.ts).
 */

/**
 *   ready   the ad states criteria, and the logbook meets every mandatory one
 *   close   only hours are missing, and at least three quarters of each are there
 *   check   nothing is missing for sure, but something has to be verified
 *   silent  the ad states no experience Geardown can read (hours, type rating, instructor rating): a licence alone
 *           never makes « Criteria met »
 *   away    a region or a licence regime the pilot does not hold
 *   far     a mandatory criterion is clearly not met
 */
export type Fit = "ready" | "close" | "check" | "silent" | "away" | "far";

/** criteria about where the job is, not about the pilot's experience */
const PLACE = new Set<CriterionResult["code"]>(["workRights", "licenceAuthority"]);
/** unknown because of the region alone: said once for the whole list, not on each offer */
const ambient = (c: CriterionResult) => c.reason === "workRightsNotDeclared" || c.reason === "workRightsCountry";
const isHours = (c: CriterionResult) => c.code.endsWith("Hours") && typeof c.required === "number";
/** share of the hours asked for that the logbook holds, 0–1 */
export const hoursShare = (c: CriterionResult): number | null => (isHours(c) ? Math.min(1, (typeof c.have === "number" ? c.have : 0) / (c.required as number)) : null);

export function fitOf(match: Match): Fit {
  const ev = match.evaluation;
  const blockers = ev.blockers;
  const own = blockers.filter((c) => !PLACE.has(c.code));
  if (own.some((c) => (hoursShare(c) ?? 0) < 0.75)) return "far";
  if (blockers.some((c) => PLACE.has(c.code)) || !match.canWork || !match.licenceValid) return "away";
  if (own.length) return "close";
  const stated = ev.criteria.filter((c) => !PLACE.has(c.code));
  // preferred criteria do not decide
  if (stated.some((c) => c.verdict === "unknown" && c.mandatory)) return "check";
  const experience = stated.filter((c) => c.code !== "licence" && c.code !== "english");
  return !experience.length ? "silent" : experience.some((c) => c.verdict === "met") ? "ready" : "check";
}

/** The criterion that decides the verdict, to say in one line: the widest gap, else what is to verify. */
export function decisive(ev: Evaluation): CriterionResult | null {
  const own = ev.blockers.filter((c) => !PLACE.has(c.code));
  const wide = [...own].sort((a, b) => (hoursShare(a) ?? -1) - (hoursShare(b) ?? -1))[0];
  return wide ?? ev.blockers[0] ?? ev.criteria.find((c) => c.verdict === "unknown" && c.mandatory && !ambient(c)) ?? null;
}

/** closest first; then ads that say little; then a criterion to build up, at home; then other regions and licences */
export type Section = "top" | "look" | "gap" | "away";
export const SECTIONS: readonly Section[] = ["top", "look", "gap", "away"];
const RANK: Record<Fit, number> = { ready: 0, close: 2, check: 3, silent: 4, far: 6, away: 7 };
const rank = (fit: Fit, onType: boolean) => (fit === "away" || fit === "far" ? RANK[fit] : Math.max(0, RANK[fit] - (onType ? 2 : 0)));
export const sectionOf = (fit: Fit, onType: boolean, reachable = true): Section => (fit === "away" || !reachable ? "away" : fit === "far" ? "gap" : rank(fit, onType) <= 2 ? "top" : "look");

export interface OfferRow {
  job: Job;
  match: Match;
  fit: Fit;
  section: Section;
  /** other ads of the same employer for the same post and aircraft */
  similar: OfferRow[];
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** "Emirates Airline", "Emirates Airlines" and "Emirates" are one employer */
export const employerKey = (company: string) =>
  norm(company).replace(/\b(airlines?|airways|aviation|group|corp|corporation|company|inc|llc|ltd|limited|gmbh|ag|sa|sas|the)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim() || norm(company).trim();
export const isConfidential = (company: string) => /^(confidential|confidentiel|anonymous|undisclosed)$/i.test(company.trim());

export type JobSort = "match" | "recent" | "salary" | "experience";

export function toRows(items: { job: Job; match: Match }[]): OfferRow[] {
  return items.map(({ job, match }) => {
    const fit = fitOf(match);
    return { job, match, fit, section: sectionOf(fit, match.onType, match.canWork && match.licenceValid), similar: [] };
  });
}

export function sortRows(rows: OfferRow[], sort: JobSort): OfferRow[] {
  const sal = (j: Job) => j.salary?.annualEur ?? -1;
  const exp = (j: Job) => j.requirements.totalHours ?? Number.MAX_SAFE_INTEGER;
  const recent = (a: OfferRow, b: OfferRow) => (b.job.postedAt ?? "").localeCompare(a.job.postedAt ?? "");
  const by: Record<JobSort, (a: OfferRow, b: OfferRow) => number> = {
    match: (a, b) => SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section) || rank(a.fit, a.match.onType) - rank(b.fit, b.match.onType) || b.match.score - a.match.score,
    recent: () => 0,
    salary: (a, b) => sal(b.job) - sal(a.job),
    experience: (a, b) => exp(a.job) - exp(b.job),
  };
  return [...rows].sort((a, b) => by[sort](a, b) || recent(a, b));
}

/** Puts an employer's ads for the same post and aircraft behind the first one, keeping the order. */
export function groupSimilar(rows: OfferRow[]): OfferRow[] {
  const first = new Map<string, OfferRow>();
  const out: OfferRow[] = [];
  for (const r of rows) {
    const { job } = r;
    // without an aircraft, only ads with the same words are the same post
    const what = job.aircraft.length ? [...job.aircraft].sort().join(",") : norm(job.title).replace(/[^a-z0-9]+/g, " ").trim();
    const k = `${employerKey(job.company)}|${job.position}|${what}|${r.section}`;
    const head = first.get(k);
    if (head) head.similar.push(r);
    else {
      const row = { ...r, similar: [] };
      first.set(k, row);
      out.push(row);
    }
  }
  return out;
}

/** Every word of the search is in the employer, the title, the place or the aircraft. `extra`: the country's name. */
export function matchesSearch(job: Job, query: string, extra = ""): boolean {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const names = job.aircraft.map((a) => { const i = typeInfo(a); return i ? `${i.manufacturer} ${i.model}` : ""; });
  const hay = norm([job.company, job.title, job.location, job.country, extra, ...job.aircraft, ...aircraftNames(job.aircraft), ...names].filter(Boolean).join(" "));
  return words.every((w) => hay.includes(w));
}

/** the names pilots use, by the first type of each group an ad's aircraft is read as */
const NAMES: [string[], string][] = [
  [["A320", "A319", "A321", "A20N", "A21N", "A19N", "A318"], "A320"],
  [["BCS1", "BCS3"], "A220"],
  [["A332", "A333", "A339"], "A330"],
  [["A359", "A35K"], "A350"],
  [["A388"], "A380"],
  [["B737", "B738", "B739", "B38M", "B39M"], "Boeing 737"],
  [["B752"], "Boeing 757"],
  [["B763"], "Boeing 767"],
  [["B772", "B77W"], "Boeing 777"],
  [["B788", "B789", "B78X"], "Boeing 787"],
  [["B744", "B748"], "Boeing 747"],
  [["E170", "E175", "E190", "E195", "E290", "E295"], "Embraer E-Jet"],
  [["E145"], "ERJ 145"],
  [["CRJ7", "CRJ9", "CRJX"], "CRJ"],
  [["AT45", "AT46", "AT75", "AT76"], "ATR 42/72"],
  [["DH8D"], "Dash 8 Q400"],
  [["DHC6"], "Twin Otter"],
  [["C68A"], "Citation Latitude"],
  [["C700"], "Citation Longitude"],
  [["C56X"], "Citation Excel/XLS"],
  [["C25A", "C25B", "C25C"], "Citation CJ"],
  [["C510"], "Citation Mustang"],
  [["E50P", "E55P"], "Phenom"],
  [["E545", "E550"], "Praetor / Legacy"],
  [["E35L"], "Legacy 600/650"],
  [["PC24"], "PC-24"],
  [["PC12"], "PC-12"],
  [["CL30", "CL35"], "Challenger 300/350"],
  [["CL60"], "Challenger 600"],
  [["GLEX"], "Global"],
  [["GL7T"], "Global 7500"],
  [["F2TH"], "Falcon 2000"],
  [["FA7X", "FA8X"], "Falcon 7X/8X"],
  [["FA6X"], "Falcon 6X"],
  [["FA900"], "Falcon 900"],
  [["FA50"], "Falcon 50"],
  [["GLF4"], "Gulfstream IV/450"],
  [["GLF5"], "Gulfstream V/550"],
  [["GLF6"], "Gulfstream G650"],
  [["G280"], "Gulfstream G280"],
  [["LJ45", "LJ75"], "Learjet 45/75"],
  [["H25B"], "Hawker 800/900"],
  [["BE20", "B350", "BE9L"], "King Air"],
  [["TBM7", "TBM8", "TBM9"], "TBM"],
];
/** An ad's aircraft as names, one per family ("A320", not the seven types its rating covers). */
export function aircraftNames(icaos: string[]): string[] {
  const out: string[] = [];
  for (const i of icaos) {
    const n = NAMES.find(([g]) => g.includes(i))?.[1] ?? i;
    if (!out.includes(n)) out.push(n);
  }
  return out;
}

/** "81 360 $", "50 000 – 90 000 $CA" (the period is added by the caller) */
export function salaryRange(s: Salary, tag: string): string {
  const f = (n: number) => {
    try {
      return new Intl.NumberFormat(tag, { style: "currency", currency: s.currency, maximumFractionDigits: n < 1000 && n % 1 ? 2 : 0 }).format(n);
    } catch {
      return `${Math.round(n)} ${s.currency}`;
    }
  };
  const a = s.min || undefined;
  const b = s.max || undefined;
  return a && b && a !== b ? `${f(a)} – ${f(b)}` : a || b ? f((a || b)!) : "";
}

/** Whole days since the offer was published; null when the employer gives no date. */
export function ageDays(job: Job, now = Date.now()): number | null {
  const t = job.postedAt ? Date.parse(job.postedAt) : NaN;
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 864e5));
}

/** Two letters for the employer's tile. */
export function initials(company: string): string {
  const w = company.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] ?? "") + (w[1]?.[0] ?? w[0]?.[1] ?? "")).toUpperCase();
}

export interface JobFilters {
  query: string;
  positions: Position[];
  regions: RegionId[];
  onType: boolean;
  salary: boolean;
}
export const NO_FILTERS: JobFilters = { query: "", positions: [], regions: [], onType: false, salary: false };
/** `except`: leaves one filter out, to count what each of its choices would give */
export const passes = (r: { job: Job; match: Match }, f: JobFilters, extra = "", except?: keyof JobFilters): boolean =>
  (except === "positions" || !f.positions.length || f.positions.includes(r.job.position)) &&
  (except === "regions" || !f.regions.length || f.regions.includes(r.job.region)) &&
  (except === "onType" || !f.onType || r.match.onType) &&
  (except === "salary" || !f.salary || !!r.job.salary) &&
  (except === "query" || matchesSearch(r.job, f.query, extra));

/* -------------------------------------------------------------- saved offers */

/** Offers kept on the device, with their content: an offer that left our sources can still be read. */
export type SavedJobs = Record<string, Job>;
export const readSaved = (raw: string | null | undefined): SavedJobs => {
  try {
    const v: unknown = JSON.parse(raw ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as SavedJobs) : {};
  } catch {
    return {};
  }
};
export const toggleSaved = (saved: SavedJobs, job: Job): SavedJobs => {
  const { [job.id]: had, ...rest } = saved;
  return had ? rest : { ...saved, [job.id]: job };
};
