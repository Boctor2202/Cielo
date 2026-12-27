"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { coachNewsFor, coachOn, gettingStarted, isDemoAccount, nextCoachChapter, type CoachChapter } from "@cielo/core";
import { useAccess } from "./access";
import { useFlights, usePilot, useTable } from "./hooks";

/* the steps ticked in this browser (Roger asked, the tour done) and the card hidden */
export type StartFlag = "gd-start-roger" | "gd-start-tour" | "gd-start-hidden";
export const startFlag = (k: StartFlag) => {
  try {
    return localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
};
export const setStartFlag = (k: StartFlag, on = true) => {
  try {
    localStorage.setItem(k, on ? "1" : "0");
  } catch {
    /* not kept */
  }
  window.dispatchEvent(new Event("gd-start"));
};

/** The steps of « Getting started » as this pilot sees them; null until the logbook has been read. */
export function useStartSteps() {
  const pilot = usePilot();
  const flights = useFlights();
  const balances = useTable("opening_balances");
  const licences = useTable("licenses");
  const rosters = useTable("rosters");
  const [tick, redraw] = useState(0);
  useEffect(() => {
    // the flags are in this browser, unknown to the server: read once the page is there
    redraw((n) => n + 1);
    const again = () => redraw((n) => n + 1);
    window.addEventListener("gd-start", again);
    return () => window.removeEventListener("gd-start", again);
  }, []);
  return useMemo(() => {
    if (!tick || !pilot || !flights || !balances || !licences || !rosters) return null;
    // an account without Roger (Basic plan, Roger switched off) cannot do that step
    let noRoger = false;
    try {
      noRoger = sessionStorage.getItem("gd-roger") === "0";
    } catch {
      /* the step stays */
    }
    return gettingStarted({
      pilot,
      flights: flights.filter((f) => f.source !== "roster").length,
      balances: balances.length,
      licences: licences.length,
      rosterLink: rosters.some((r) => r.source === "ical_url"),
      askedRoger: startFlag("gd-start-roger"),
      toured: startFlag("gd-start-tour"),
    }).filter((s) => s.id !== "roger" || s.done || !noRoger);
  }, [tick, pilot, flights, balances, licences, rosters]);
}

/* ---------------------------------------------------- tutorial mode */

export interface CoachState {
  /** the pilot's choice in this browser; null: never chosen */
  choice: boolean | null;
  chapter: CoachChapter | null;
  index: number;
  skipped: CoachChapter[];
  /** the chapter just finished: its closing message is on the screen */
  ended: boolean;
  /** the new feature being shown (coachNews); null: none */
  news: string | null;
  /** its first message, before "Show me" */
  intro: boolean;
  /** this opening has shown its new feature, or had none to show */
  newsDone: boolean;
  newsOff: boolean;
}
const FIRST: CoachState = { choice: null, chapter: null, index: 0, skipped: [], ended: false, news: null, intro: false, newsDone: false, newsOff: false };
let state = FIRST;
let read = false;
const subs = new Set<() => void>();
export const coachState = () => {
  if (!read && typeof window !== "undefined") {
    read = true;
    try {
      const v = localStorage.getItem("gd-coach");
      state = { ...FIRST, choice: v === "1" ? true : v === "0" ? false : null, newsOff: localStorage.getItem("gd-news-off") === "1" };
    } catch {
      /* never chosen */
    }
  }
  return state;
};
export const setCoach = (p: Partial<CoachState>) => {
  state = { ...coachState(), ...p };
  subs.forEach((f) => f());
};
export const useCoachState = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), coachState, () => FIRST);
export const keepCoach = (choice: boolean) => {
  try {
    localStorage.setItem("gd-coach", choice ? "1" : "0");
  } catch {
    /* for this visit only */
  }
  setCoach({ choice });
};

/** Turns the mode off, at once and until the pilot turns it on again. */
export const stopCoach = () => {
  keepCoach(false);
  setCoach({ chapter: null, index: 0, skipped: [], ended: false });
};

const seenNews = (): string[] => {
  try {
    return (localStorage.getItem("gd-news") ?? "").split(",").filter(Boolean);
  } catch {
    return [];
  }
};
const store = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* for this visit only */
  }
};
/** The new feature was seen (or closed): never shown again in this browser. */
export const endNews = () => {
  const { news } = coachState();
  if (!news) return;
  store("gd-news", [...new Set([...seenNews(), news])].join(","));
  setCoach({ news: null, intro: false, index: 0 });
};
/** Whether new features are shown when Geardown opens. */
export const setNewsOff = (off: boolean) => {
  store("gd-news-off", off ? "1" : "0");
  endNews();
  setCoach({ newsOff: off, newsDone: true });
};
/** The new feature to show at this opening, until it is shown. */
export function usePendingNews() {
  const { allowed } = useCoach();
  const pilot = usePilot();
  const { newsDone, newsOff } = useCoachState();
  const since = pilot?.trialStartedAt ?? pilot?.createdAt;
  const access = useAccess();
  const max = access.has("ftl");
  const write = access.canWrite;
  return useMemo(() => (allowed && !newsDone && !newsOff ? coachNewsFor({ platform: "web", seen: seenNews(), accountSince: since, now: Date.now(), max, write }) : null), [allowed, newsDone, newsOff, since, max, write]);
}

export function useCoach() {
  const s = useCoachState();
  const steps = useStartSteps();
  const pilot = usePilot();
  const flights = useFlights();
  const balances = useTable("opening_balances");
  const access = useAccess();
  const manualFlight = !!flights?.some((f) => f.source === "manual");
  const allowed = !!pilot && access.canWrite && !isDemoAccount(pilot.email);
  return {
    allowed,
    steps,
    manualFlight,
    on: allowed && !!steps && coachOn(s.choice, { steps, flights: (flights?.length ?? 0) + (balances?.length ?? 0) }),
    /** from the first step left; everything done: the tour of the app again (the caller opens the Overview) */
    start: (chapter?: CoachChapter) => {
      endNews();
      keepCoach(true);
      setStartFlag("gd-start-hidden", false);
      setCoach({ chapter: chapter ?? nextCoachChapter({ steps: steps ?? [], manualFlight, skipped: [] }) ?? "tour", index: 0, skipped: [], ended: false });
    },
  };
}
