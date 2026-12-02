import type { Pilot } from "./types";

/**
 * « Getting started »: the steps that give a new pilot the whole of Geardown, each ticked by itself once done (the
 * profile filled in, licences entered, flights imported, the roster link connected, a signature drawn, Roger asked,
 * the app's other screens opened). Shown on the Overview until every step is done or the pilot hides it.
 */
export const START_STEPS = ["profile", "licences", "import", "roster", "signature", "roger", "tour"] as const;
export type StartStep = (typeof START_STEPS)[number];

export interface StartState {
  pilot: Pick<Pilot, "fullName" | "displayName" | "homeBaseIcao" | "authority" | "signatureDataUrl"> | null | undefined;
  /** flights in the logbook (not counting a flight that only came from the roster) */
  flights: number;
  /** carried totals of a previous logbook */
  balances: number;
  licences: number;
  /** a roster calendar link connected */
  rosterLink: boolean;
  /** the pilot asked Roger a question on this device */
  askedRoger: boolean;
  /** the pilot opened the app's tour step on this device */
  toured: boolean;
}

export function gettingStarted(s: StartState): { id: StartStep; done: boolean }[] {
  const p = s.pilot;
  const done: Record<StartStep, boolean> = {
    profile: !!p && !!(p.displayName || p.fullName)?.trim() && !!p.homeBaseIcao && !!p.authority,
    licences: s.licences > 0,
    import: s.flights > 0 || s.balances > 0,
    roster: s.rosterLink,
    signature: !!p?.signatureDataUrl,
    roger: s.askedRoger,
    tour: s.toured,
  };
  return START_STEPS.map((id) => ({ id, done: done[id] }));
}
