// Which getting-started e-mail a pilot is due, from the day their account started and what their logbook holds.
// Kept apart from the function (no Deno, no database) so it can be tested.

export type LifecycleKind = "welcome" | "import_d2" | "roster_d5" | "import_d10" | "import_d18";

export interface PilotFacts {
  /** the start of the account's trial, else the account's creation */
  startedAt: string;
  /** flights in the logbook (deleted ones left out) */
  flights: number;
  /** a roster imported or a crew calendar subscribed */
  hasRoster: boolean;
  /** a paid subscription running */
  subscribed: boolean;
  /** the e-mails already sent to this pilot */
  sent: ReadonlySet<LifecycleKind>;
}

/** Same as TRIAL_DAYS in packages/core/src/access.ts. */
export const TRIAL_DAYS = 30;
const DAY = 86_400_000;

/**
 * Each e-mail has a window, in days since the account started: it goes once, on the first run inside its window.
 * The windows are two days long, so a day the job did not run is caught up the next day, and an account that
 * started before these e-mails existed never gets the early ones late. The last one stays open until the trial's
 * last days, as it is the only reminder left after day 20.
 */
const WINDOWS: { kind: LifecycleKind; from: number; to: number; when: (f: PilotFacts) => boolean }[] = [
  { kind: "welcome", from: 0, to: 2, when: () => true },
  // an empty logbook: the import, three times during the trial with a different angle each time
  { kind: "import_d2", from: 2, to: 4, when: (f) => f.flights === 0 },
  { kind: "roster_d5", from: 5, to: 7, when: (f) => !f.hasRoster },
  { kind: "import_d10", from: 10, to: 12, when: (f) => f.flights === 0 },
  // the last nudge: from day 18 and, if the job missed it or the account is older than these e-mails, until the day
  // before the trial ends, so a pilot who never imported still hears from us before the trial is over
  { kind: "import_d18", from: 18, to: TRIAL_DAYS - 1, when: (f) => f.flights === 0 },
];

/** The e-mail due now (at most one a run, so a pilot never gets two at once), or null. */
export function dueEmail(f: PilotFacts, now: number): LifecycleKind | null {
  const age = (now - Date.parse(f.startedAt)) / DAY;
  if (!Number.isFinite(age) || age < 0) return null;
  for (const w of WINDOWS) if (age >= w.from && age < w.to && !f.sent.has(w.kind) && w.when(f)) return w.kind;
  return null;
}

/** Days left in the trial (0 once over), for the e-mails that mention it; null for a subscribed pilot. */
export function trialDaysLeft(f: Pick<PilotFacts, "startedAt" | "subscribed">, now: number): number | null {
  if (f.subscribed) return null;
  return Math.max(0, Math.ceil((Date.parse(f.startedAt) + TRIAL_DAYS * DAY - now) / DAY));
}

/** The oldest account start a run looks at: older accounts are past every window. */
export const OLDEST_WINDOW_DAYS = Math.max(...WINDOWS.map((w) => w.to));
