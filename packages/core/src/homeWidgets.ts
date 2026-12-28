/**
 * What the iPhone home screen widgets show, and when it changes. A widget cannot run the app: it is handed a series of
 * dated entries, so that « next duty » and « in 12 days » stay right for two weeks without opening Geardown.
 */
export const WIDGET_DAYS = 14;
const DAY = 86_400_000;

/** The instants at which a widget must change: now, each midnight UTC and each duty that begins. */
export function widgetMoments(now: number, dutyStarts: readonly number[], days = WIDGET_DAYS, max = 60): number[] {
  const end = now + days * DAY;
  const out = new Set<number>([now]);
  for (let m = (Math.floor(now / DAY) + 1) * DAY; m <= end; m += DAY) out.add(m);
  for (const s of dutyStarts) if (s > now && s <= end) out.add(s);
  return [...out].sort((a, b) => a - b).slice(0, max);
}

/** The duties still ahead at that instant, soonest first. */
export const dutiesAhead = <T extends { at: number }>(duties: readonly T[], at: number, n = 2): T[] =>
  duties.filter((d) => d.at > at).sort((a, b) => a.at - b.at).slice(0, n);

export interface WidgetDue {
  label: string;
  /** days left at that instant; negative once expired */
  days: number;
  level: "ok" | "soon" | "late";
}
/** Deadlines (documents and recencies), soonest first; one expired for more than 30 days is no longer shown. */
export function widgetDues(items: readonly { label: string; until: string }[], at: number, n = 3): WidgetDue[] {
  const today = Math.floor(at / DAY);
  return items
    .map(({ label, until }) => ({ label, days: Math.floor(Date.parse(until.slice(0, 10)) / DAY) - today }))
    .filter((d) => Number.isFinite(d.days) && d.days >= -30)
    .sort((a, b) => a.days - b.days)
    .slice(0, n)
    .map((d) => ({ ...d, level: d.days < 0 ? "late" : d.days <= 30 ? "soon" : "ok" }));
}
