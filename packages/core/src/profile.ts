/** The pilot's first name for a greeting, from the profile only: the display name, else the full name's first word. */
export function pilotFirstName(p: { displayName?: string | null; fullName?: string | null } | undefined): string | undefined {
  const word = (s?: string | null) => s?.trim().split(/\s+/)[0] || undefined;
  return word(p?.displayName) ?? word(p?.fullName);
}

/** Part of the day for a greeting, in the device's local time: morning 05:00–11:59, afternoon 12:00–17:59, else evening. */
export function dayPart(d: Date = new Date()): "morning" | "afternoon" | "evening" {
  const h = d.getHours();
  return h >= 5 && h < 12 ? "morning" : h >= 12 && h < 18 ? "afternoon" : "evening";
}

/**
 * Stripes on the pilot's epaulette, from the rank as typed: 4 for a captain, 3 for a first officer, 2 for a
 * second officer or a student. Undefined when the rank does not say.
 */
export function rankStripes(rank?: string | null): 2 | 3 | 4 | undefined {
  const r = (rank ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (!r.trim()) return undefined;
  if (/\b(captain|commander|commandant|cdb|cmdr|capt|pic)\b/.test(r) && !/first officer/.test(r)) return 4;
  if (/first officer|\bf\/?o\b|\bsfo\b|\bopl\b|officier pilote|copilot|co-pilot|copilote/.test(r)) return 3;
  if (/second officer|\bs\/?o\b|student|eleve|cadet|trainee/.test(r)) return 2;
  return undefined;
}

/** Age in whole years on a day (both YYYY-MM-DD). */
export function ageOn(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

/** The flag emoji of an ISO 3166-1 alpha-2 country. */
export const flagEmoji = (cc?: string | null) =>
  cc && /^[A-Za-z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "";

type Doc = { kind: string; code: string; validUntil?: string | null; issuedOn?: string | null; number?: string; authority?: string; deletedAt?: string | null };
const valid = (d: Doc, today: string) => !d.deletedAt && (!d.validUntil || d.validUntil >= today);
/** the latest document of a kind: valid first, then the one valid the longest */
const latest = <D extends Doc>(docs: D[], kind: (k: string) => boolean, today: string) =>
  docs
    .filter((d) => !d.deletedAt && kind(d.kind))
    .sort((a, b) => Number(valid(b, today)) - Number(valid(a, today)) || (b.validUntil ?? "9999").localeCompare(a.validUntil ?? "9999"))[0];

const LICENCE_RANK = ["ATPL", "MPL", "CPL", "PPL", "LAPL", "SPL", "BPL"];

/** The pilot's main documents, from the Licences page: the highest licence, the medical, the language proficiency. */
/** Class 1 before Class 2 before the LAPL medical: a pilot often holds several, all worth showing. */
const medicalRank = (code: string) => (/\b(class|classe|klasse|clase)\s*1\b/i.test(code) ? 0 : /\b(class|classe|klasse|clase)\s*2\b/i.test(code) ? 1 : /lapl/i.test(code) ? 2 : 3);

export function pilotCredentials<D extends Doc>(docs: D[], today: string): { licence?: D; medical?: D; medicals: D[]; language?: D; languages: D[] } {
  const licences = docs.filter((d) => !d.deletedAt && d.kind === "licence");
  const rank = (d: D) => {
    const i = LICENCE_RANK.findIndex((x) => d.code.toUpperCase().startsWith(x));
    return i < 0 ? 99 : i;
  };
  const licence = [...licences].sort((a, b) => rank(a) - rank(b) || Number(valid(b, today)) - Number(valid(a, today)))[0];
  const languages = docs.filter((d) => !d.deletedAt && d.kind === "language");
  // English first: the one airlines and the profile ask for (a French pilot's licence often lists French 6 too)
  const english = latest(languages.filter((d) => /english|anglais|englisch|ingl[eé]s/i.test(d.code)), () => true, today);
  // every valid medical, the highest class first (one per class); without a valid one, the latest expired
  const allMedicals = docs
    .filter((d) => !d.deletedAt && d.kind === "medical")
    .sort((a, b) => Number(valid(b, today)) - Number(valid(a, today)) || medicalRank(a.code) - medicalRank(b.code) || (b.validUntil ?? "9999").localeCompare(a.validUntil ?? "9999"));
  const seen = new Set<string>();
  const validOnes = allMedicals.filter((d) => valid(d, today) && !seen.has(d.code.trim().toLowerCase()) && seen.add(d.code.trim().toLowerCase()));
  const medicals = validOnes.length ? validOnes : allMedicals.slice(0, 1);
  return { licence, medical: medicals[0], medicals, language: english ?? latest(docs, (k) => k === "language", today), languages };
}

/**
 * Aircraft flown under a type rating that bears another name: the Citation Latitude (C68A in a flight plan) is flown
 * on the Cessna 680 rating, and C680 is also the code of another aircraft, the Citation Sovereign. A pilot who flies
 * the Latitude must not be shown as flying the Sovereign. Only pairs confirmed are listed.
 */
const FLOWN_ON_RATING: Record<string, string[]> = { C68A: ["C680", "C680A"] };
/** Names of ratings that can only mean one aircraft. */
const AIRCRAFT_OF_RATING: Record<string, string> = { C680A: "C68A" };

/**
 * Current types the app can suggest, as aircraft codes: the types flown in the last 90 days, most recent first, then
 * the valid type ratings ("TR A320" → "A320") that none of them already covers.
 */
export function suggestedCurrentTypes(
  docs: Doc[],
  flights: { date: string; aircraftTypeIcao?: string | null; deletedAt?: string | null; isFstd?: boolean }[],
  today: string,
): string[] {
  const out: string[] = [];
  const add = (x?: string | null) => {
    const v = (x ?? "").trim().toUpperCase();
    // a type designator, not a class rating (SEP, MEP, SET, TMG…)
    if (v && v.length <= 6 && !/^(SEP|MEP|SET|MET|SES|MES|TMG|SPL|IR|NVFR)$/.test(v) && !out.includes(v)) out.push(v);
  };
  const since = new Date(Date.parse(`${today}T00:00:00Z`) - 90 * 86_400_000).toISOString().slice(0, 10);
  [...flights]
    .filter((f) => !f.deletedAt && !f.isFstd && f.date >= since && f.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))
    .forEach((f) => add(f.aircraftTypeIcao));
  const flown = [...out];
  for (const d of docs) {
    if ((d.kind !== "type_rating" && d.kind !== "rating") || !valid(d, today)) continue;
    const rating = (d.code.replace(/^(TR|TYPE RATING)\s*/i, "").split(/[\s/(]/)[0] ?? "").toUpperCase();
    if (flown.some((x) => FLOWN_ON_RATING[x]?.includes(rating))) continue;
    add(AIRCRAFT_OF_RATING[rating] ?? rating);
  }
  return out;
}
