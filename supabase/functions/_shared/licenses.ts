// Copy of the alert logic of packages/core/src/licenses.ts (+ daysBetween from packages/core/src/time.ts).
// Edge functions cannot import workspace packages: keep both in sync when changing the rules
// (packages/core/test/license-alerts.test.ts compares them).

export const DEFAULT_ALERT_DAYS = [90, 30, 7];

/** Whole days from date a to date b (YYYY-MM-DD or ISO strings, UTC). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}

/** A date moved by whole months, kept in its month (31 August + 6 months: 28 February). */
function addMonths(iso: string, months: number): { date: string; clamped: boolean } {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return { date: new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10), clamped: d > last };
}

/** Days before the expiry at which an EASA medical examination becomes a revalidation (MED.A.045(b)). */
export const MEDICAL_REVALIDATION_DAYS = 45;

type RevalidationDoc = { kind: string; code: string; validUntil?: string | null; authority?: string | null };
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
