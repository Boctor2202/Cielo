import type { CriterionResult } from "./evaluate";
import { aircraftNames, decisive, type OfferRow } from "./present";
import type { RegionId } from "./regions";
import type { JobT, JobTextKey } from "./text";
import type { Job } from "./types";

/** Sentences made from an offer, the same on the site and in the app. `nf` writes a number, `country` a country's name. */
export interface Wording {
  t: JobT;
  nf: (n: number) => string;
  country: (code: string) => string;
}

export const isHourCriterion = (c: CriterionResult) => c.code.endsWith("Hours") && typeof c.required === "number";
/** "PIC hours on jet" */
export const criterionName = (c: CriterionResult, w: Wording): string => w.t(`req.${c.code}` as JobTextKey) + (c.qualifier ? ` ${w.t(`q.${c.qualifier}`)}` : "");

const REGION_ID = new Set(["EU", "UK", "US", "CA", "ME", "APAC", "AFRICA", "LATAM", "OTHER"]);
/** the criterion holds a country ("FR") or, for the pilot's own rights, region ids */
const place = (v: string, w: Wording) => (REGION_ID.has(v) ? w.t(`region.${v as RegionId}`) : w.country(v));
export function criterionValue(c: CriterionResult, which: "required" | "have", w: Wording): string {
  const v = c[which];
  // regions guessed from the licence are not the pilot's own answer
  if (which === "have" && c.reason === "workRightsNotDeclared") return "";
  if (v === undefined) return "";
  if (isHourCriterion(c)) return `${w.nf(Number(v))} h`;
  if (c.code === "typeRating") return aircraftNames(String(v).split(" / ")).join(" / ");
  if (c.code === "workRights") return String(v).split(", ").map((x) => place(x, w)).join(", ");
  if (c.code === "english" && which === "required") return `≥ ${v}`;
  return String(v);
}

/** What decides the verdict, in one line; null when the verdict says it all. */
export function decisiveLine(row: Pick<OfferRow, "job" | "match" | "fit">, w: Wording): string | null {
  if (row.fit === "ready" || row.fit === "silent") return null;
  const c = decisive(row.match.evaluation);
  // a region the pilot did not tick, without a stated work-rights criterion to quote
  if (row.fit === "away" && (!c || c.verdict === "unknown")) return w.t("line.region", { value: w.t(`region.${row.job.region}`) });
  if (!c) return null;
  const value = criterionValue(c, "required", w);
  const name = criterionName(c, w);
  const what = c.code === "licence" || c.code === "typeRating" || c.code === "english" ? `${name} ${value}` : name;
  if (c.verdict === "unknown") return w.t("line.verify", { what: isHourCriterion(c) ? `${name} (${value})` : what });
  if (isHourCriterion(c)) return w.t("line.hours", { missing: w.nf(Number(c.required) - Number(c.have ?? 0)), what: name });
  if (c.code === "licenceAuthority") return w.t("line.licenceAuthority", { value });
  if (c.code === "workRights") return w.t("line.workRights", { value });
  return w.t("line.other", { what });
}

/** "Calgary, Canada" (an aggregator's "US" alone as a place is only the country) */
export function placeOf(job: Job, w: Wording): string {
  const country = job.country ? w.country(job.country) : "";
  const loc = (job.location ?? "").split(",")[0]!.trim();
  if (!loc || loc.toUpperCase() === job.country || !country) return loc.toUpperCase() === job.country ? country : loc || country;
  // "Nederland" given as a town is the country in its own language: one word is enough
  return job.source === "adzuna" && LOCAL_COUNTRY.has(loc.toLowerCase()) ? country : loc.toLowerCase() === country.toLowerCase() ? country : `${loc}, ${country}`;
}
const LOCAL_COUNTRY = new Set("nederland,schweiz,deutschland,österreich,france,italia,españa,polska,belgië,belgique,brasil,méxico,south africa,uk,united kingdom,singapore,australia,canada,new zealand,india".split(","));
