import { daysBetween } from "./time";
import type { License } from "./types";

export type ValidityState = "valid" | "expiring" | "expired" | "no_expiry";

export interface LicenseStatus {
  state: ValidityState;
  daysLeft?: number;
  /** The alert threshold currently crossed (e.g. 30 when 12 days left with [90,30,7]) */
  threshold?: number;
}

export const DEFAULT_ALERT_DAYS = [90, 30, 7];

export function licenseStatus(l: Pick<License, "validUntil" | "alertDays">, today: string): LicenseStatus {
  if (!l.validUntil) return { state: "no_expiry" };
  const daysLeft = daysBetween(today, l.validUntil);
  if (daysLeft < 0) return { state: "expired", daysLeft };
  const thresholds = [...(l.alertDays?.length ? l.alertDays : DEFAULT_ALERT_DAYS)].sort((a, b) => a - b);
  const crossed = thresholds.find((d) => daysLeft <= d);
  const max = thresholds[thresholds.length - 1] ?? 90;
  return { state: daysLeft <= max ? "expiring" : "valid", daysLeft, threshold: crossed };
}

/** Days before the expiry at which an EASA medical examination becomes a revalidation (MED.A.045(b)). */
export const MEDICAL_REVALIDATION_DAYS = 45;

type RevalidationDoc = Pick<License, "kind" | "code" | "validUntil"> & { authority?: string | null };
type RevalidationPilot = { regulatoryFramework?: string | null; authority?: string | null } | null;

/**
 * First day on which a document can be revalidated without shortening its validity: the new period then runs from the
 * current expiry. 45 days before for a medical (MED.A.045(b)); 3 months before for class, type and instrument ratings
 * (FCL.740, FCL.625, FCL.835: proficiency check). Null for other documents and for rules other than Part-FCL / Part-MED.
 */
export function revalidationOpensOn(l: RevalidationDoc, pilot?: RevalidationPilot): string | null {
  if (!l.validUntil) return null;
  if (pilot?.regulatoryFramework && pilot.regulatoryFramework !== "EASA") return null;
  if (pilot?.authority && !["EASA", "UKCAA", "FOCA"].includes(pilot.authority)) return null;
  if (/\b(FAA|CASA|TCCA|Transport Canada)\b/i.test(l.authority ?? "")) return null;
  const code = l.code.trim();
  if (l.kind === "medical") return new Date(Date.parse(l.validUntil.slice(0, 10)) - MEDICAL_REVALIDATION_DAYS * 86_400_000).toISOString().slice(0, 10);
  const instrument = /^(IR|EIR|CB-?IR|BIR)\b/i.test(code);
  const rating = l.kind === "type_rating" || l.kind === "class_rating" || (l.kind === "rating" && /^(TR|SEP|MEP|SET|TMG|SE|ME)\b/i.test(code));
  return instrument && /rating$/.test(l.kind) || rating ? addMonths(l.validUntil, -3).date : null;
}

/** Where the pilot stands today: the window's first day and whether it is open. Null when expired or without a window. */
export function revalidationWindow(l: RevalidationDoc, today: string, pilot?: RevalidationPilot): { opensOn: string; open: boolean } | null {
  const opensOn = revalidationOpensOn(l, pilot);
  return !opensOn || l.validUntil!.slice(0, 10) < today ? null : { opensOn, open: opensOn <= today };
}

export interface DocumentAlert {
  daysLeft: number;
  /** the day the document can be revalidated without shortening its validity */
  opens?: boolean;
  /** an alert before that day: when it comes */
  opensOn?: string;
}

/**
 * The alerts of a document, furthest first: its thresholds, the expiry day, and the day its revalidation opens. A
 * threshold within 3 days of that day is dropped: one message rather than two.
 */
export function documentAlerts(l: RevalidationDoc & { alertDays?: number[] | null }, pilot?: RevalidationPilot): DocumentAlert[] {
  if (!l.validUntil) return [];
  const opensOn = revalidationOpensOn(l, pilot);
  const w = opensOn ? daysBetween(opensOn, l.validUntil) : null;
  const days = new Set([...(l.alertDays?.length ? l.alertDays : DEFAULT_ALERT_DAYS), 0]);
  const out: DocumentAlert[] = [...days]
    .filter((d) => w === null || d === 0 || Math.abs(d - w) > 3)
    .map((d) => (w !== null && d > w ? { daysLeft: d, opensOn: opensOn! } : { daysLeft: d }));
  if (w !== null) out.push({ daysLeft: w, opens: true });
  return out.sort((a, b) => b.daysLeft - a.daysLeft);
}

/** Alerts due today: a document crosses one of its thresholds exactly today, expires today, or can be revalidated from today. */
export function alertsDueToday<L extends RevalidationDoc & { alertDays?: number[] | null; deletedAt?: string | null }>(
  licenses: L[],
  today: string,
  pilotOf?: (l: L) => RevalidationPilot | undefined,
): ({ license: L } & DocumentAlert)[] {
  const out: ({ license: L } & DocumentAlert)[] = [];
  for (const l of licenses) {
    if (l.deletedAt || !l.validUntil) continue;
    const d = daysBetween(today, l.validUntil);
    const due = documentAlerts(l, pilotOf?.(l)).find((a) => a.daysLeft === d);
    if (due) out.push({ license: l, ...due });
  }
  return out;
}

/** Suggested catalogue for the license form (EASA Part-FCL first). */
export const LICENSE_CATALOGUE: { kind: License["kind"]; code: string }[] = [
  { kind: "licence", code: "LAPL(A)" },
  { kind: "licence", code: "PPL(A)" },
  { kind: "licence", code: "CPL(A)" },
  { kind: "licence", code: "MPL" },
  { kind: "licence", code: "ATPL(A)" },
  { kind: "licence", code: "PPL(H)" },
  { kind: "licence", code: "CPL(H)" },
  { kind: "licence", code: "ATPL(H)" },
  { kind: "licence", code: "SPL" },
  { kind: "medical", code: "Class 1" },
  { kind: "medical", code: "Class 2" },
  { kind: "medical", code: "LAPL medical" },
  { kind: "class_rating", code: "SEP(land)" },
  { kind: "class_rating", code: "MEP(land)" },
  { kind: "class_rating", code: "TMG" },
  { kind: "type_rating", code: "TR" },
  { kind: "skill_rating", code: "IR(A)" },
  { kind: "skill_rating", code: "IR(A) ME" },
  { kind: "skill_rating", code: "BIR" },
  { kind: "skill_rating", code: "CB-IR(A)" },
  { kind: "skill_rating", code: "FI(A)" },
  { kind: "skill_rating", code: "CRI(A)" },
  { kind: "skill_rating", code: "IRI(A)" },
  { kind: "skill_rating", code: "TRI(A)" },
  { kind: "skill_rating", code: "FE(A)" },
  { kind: "skill_rating", code: "Night rating" },
  { kind: "skill_rating", code: "Aerobatic" },
  { kind: "skill_rating", code: "Mountain" },
  { kind: "class_rating", code: "SET(land)" },
  { kind: "class_rating", code: "SEP(sea)" },
  { kind: "skill_rating", code: "EIR" },
  { kind: "skill_rating", code: "TRE(A)" },
  { kind: "skill_rating", code: "SFI(A)" },
  { kind: "skill_rating", code: "MCCI(A)" },
  { kind: "skill_rating", code: "Towing" },
  { kind: "radio", code: "FRTOL (radiotelephony)" },
  { kind: "radio", code: "Restricted radiotelephony" },
  { kind: "insurance", code: "Loss of licence" },
  { kind: "insurance", code: "Liability" },
  { kind: "endorsement", code: "Tailwheel" },
  { kind: "endorsement", code: "Variable pitch propeller" },
  { kind: "endorsement", code: "Retractable undercarriage" },
  { kind: "endorsement", code: "Pressurised" },
  { kind: "endorsement", code: "EFIS" },
  { kind: "language", code: "LPE English" },
  { kind: "language", code: "LPE French" },
  { kind: "other", code: "OPC / LPC" },
  { kind: "other", code: "Line check" },
  { kind: "other", code: "Dangerous goods" },
  { kind: "other", code: "CRM" },
  { kind: "other", code: "SEP / safety training" },
  { kind: "other", code: "Passport" },
  { kind: "other", code: "Crew ID / Badge" },
];

/* ---------- Language proficiency (FCL.055) ---------- */

/** Languages offered for an LPE; any other can be typed. Stored in English, as screening software reads it. */
export const LPE_LANGUAGES = ["English", "French", "Spanish", "German", "Italian", "Portuguese", "Dutch", "Arabic", "Chinese", "Russian", "Japanese"] as const;

/** Validity of a language proficiency endorsement (EASA FCL.055): level 4 four years, 5 six years, 6 no expiry. */
export function lpeValidUntil(level: number, assessedOn: string | null | undefined): string | null {
  if (!assessedOn || level >= 6) return null;
  const years = level === 5 ? 6 : 4;
  const d = new Date(`${assessedOn.slice(0, 10)}T12:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d.toISOString().slice(0, 10);
}

/** "LPE English 6" ⇄ { language: "English", level: 6 } */
export function lpeCode(language: string, level?: number): string {
  return `LPE ${language.trim()}${level ? ` ${level}` : ""}`.trim();
}
export function parseLpe(code: string): { language: string; level?: number } {
  const m = code.trim().match(/^(?:LPE\s+)?(.*?)(?:\s+(?:level\s*|niveau\s*)?([4-6]))?$/i);
  return { language: m?.[1]?.trim() ?? "", level: m?.[2] ? Number(m[2]) : undefined };
}

/* ---------- Medical certificates (EASA MED.A.045) ---------- */

export type MedicalClass = "Class 1" | "Class 2" | "LAPL medical";
export const MEDICAL_CLASSES: MedicalClass[] = ["Class 1", "Class 2", "LAPL medical"];
/** The class behind a stored title, also as printed on French certificates ("Classe 2"). Class 1 when unknown. */
export function medicalClassOf(code: string | null | undefined): MedicalClass {
  const c = (code ?? "").toUpperCase();
  return /LAPL/.test(c) ? "LAPL medical" : /\b(2|II)\b/.test(c) ? "Class 2" : "Class 1";
}
/** Age at the examination, in the bands the validity depends on. */
export type AgeBand = "u40" | "40to49" | "50to59" | "60plus";
export const AGE_BANDS: AgeBand[] = ["u40", "40to49", "50to59", "60plus"];
/** Usual limitation codes written on a medical certificate. */
export const MEDICAL_LIMITATIONS = ["VDL", "VML", "VNL", "CCL", "OML", "OCL", "SIC", "TML", "RXO"] as const;

/**
 * Months of validity of a medical certificate (MED.A.045): class 1 twelve months, six from 60 or from 40 in
 * single-pilot commercial passenger operations; class 2 sixty months under 40, 24 under 50, then 12;
 * LAPL sixty months under 40, then 24.
 */
export function medicalValidityMonths(cls: MedicalClass, age: AgeBand, singlePilotPax = false): number {
  if (cls === "Class 1") return age === "60plus" || (singlePilotPax && age !== "u40") ? 6 : 12;
  if (cls === "Class 2") return age === "u40" ? 60 : age === "40to49" ? 24 : 12;
  return age === "u40" ? 60 : 24;
}

/** A date moved by whole months, kept in its month (31 August + 6 months: 28 February). */
function addMonths(iso: string, months: number): { date: string; clamped: boolean } {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return { date: new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10), clamped: d > last };
}

/** true when an examination revalidates a certificate: on its expiry date or within the 45 days before. */
export function isMedicalRevalidation(examOn: string, previousUntil: string | null | undefined): boolean {
  if (!previousUntil) return false;
  const days = (Date.parse(previousUntil.slice(0, 10)) - Date.parse(examOn.slice(0, 10))) / 86_400_000;
  return days >= 0 && days <= MEDICAL_REVALIDATION_DAYS;
}

/**
 * Last day of validity of a medical certificate (MED.A.045). Revalidation (examination within the 45 days before the
 * previous expiry): the period runs from that expiry. Otherwise, initial issue or renewal: from the examination date
 * (the day before the anniversary).
 */
export function medicalValidUntil(cls: MedicalClass, examOn: string | null | undefined, age: AgeBand, singlePilotPax = false, previousUntil?: string | null): string | null {
  if (!examOn) return null;
  const months = medicalValidityMonths(cls, age, singlePilotPax);
  if (previousUntil && isMedicalRevalidation(examOn, previousUntil)) return addMonths(previousUntil, months).date;
  const { date, clamped } = addMonths(examOn, months);
  return clamped ? date : new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10);
}

/**
 * The expiry an examination revalidates, found in the pilot's own documents: the saved date of the certificate being
 * edited, another certificate of the same class, or, for a certificate already revalidated, the expiry its own validity
 * was counted from. Null when the examination revalidates nothing known.
 */
export function previousMedicalExpiry(
  cls: MedicalClass,
  examOn: string | null | undefined,
  licenses: Pick<License, "id" | "kind" | "code" | "validUntil">[],
  editedId?: string,
): string | null {
  if (!examOn) return null;
  const known = licenses.filter((l) => l.kind === "medical" && medicalClassOf(l.code) === cls && l.validUntil).map((l) => ({ id: l.id, until: l.validUntil!.slice(0, 10) }));
  const direct = known.filter((l) => isMedicalRevalidation(examOn, l.until)).map((l) => l.until).sort();
  if (direct.length) return direct[direct.length - 1]!;
  const own = editedId ? known.find((l) => l.id === editedId)?.until : undefined;
  if (own) for (const m of [6, 12, 24, 60]) {
    const from = addMonths(own, -m).date;
    if (isMedicalRevalidation(examOn, from)) return from;
  }
  return null;
}

/** Which fields a document form shows, by category. */
export interface DocumentForm {
  number: boolean;
  authority: "authority" | "aemc" | "organisation" | false;
  issued: "issuedOn" | "examOn" | "assessedOn" | "obtainedOn" | false;
  /** true: shown; "optional": hidden behind a link (licences do not expire); false: none */
  validity: true | "optional" | false;
  lastCheck: boolean;
}
export const DOCUMENT_FORMS: Record<License["kind"], DocumentForm> = {
  licence: { number: true, authority: "authority", issued: "issuedOn", validity: "optional", lastCheck: false },
  medical: { number: false, authority: "aemc", issued: "examOn", validity: true, lastCheck: false },
  rating: { number: false, authority: "authority", issued: "issuedOn", validity: true, lastCheck: true },
  class_rating: { number: false, authority: "authority", issued: "issuedOn", validity: true, lastCheck: true },
  type_rating: { number: false, authority: "authority", issued: "issuedOn", validity: true, lastCheck: true },
  skill_rating: { number: false, authority: "authority", issued: "issuedOn", validity: "optional", lastCheck: true },
  endorsement: { number: false, authority: false, issued: "obtainedOn", validity: false, lastCheck: false },
  language: { number: false, authority: "authority", issued: "assessedOn", validity: true, lastCheck: false },
  radio: { number: true, authority: "authority", issued: "issuedOn", validity: "optional", lastCheck: false },
  insurance: { number: true, authority: "organisation", issued: "issuedOn", validity: true, lastCheck: false },
  other: { number: true, authority: "organisation", issued: "issuedOn", validity: true, lastCheck: false },
};

/** Any kind of rating (class, type, additional, or the older single "rating" category). */
export const isRatingKind = (k: string) => k === "rating" || k === "class_rating" || k === "type_rating" || k === "skill_rating";

/** Categories offered in the document forms, in display order ("rating" stays readable but is not offered). */
export const DOCUMENT_KINDS = ["licence", "class_rating", "type_rating", "skill_rating", "medical", "language", "radio", "insurance", "endorsement", "other"] as const;
