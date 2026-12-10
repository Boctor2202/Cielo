"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useLocale } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { liveQuery, type Subscription } from "dexie";
import type { Flight } from "@cielo/core";
import { formatDuration, isoDate, type Locale, type TableMap, type TableName, intlTag } from "@cielo/core";
import { db } from "./db";
import { allTypes, ensurePilot } from "./repo";

export function useTable<T extends TableName>(table: T): TableMap[T][] | undefined {
  return useLiveQuery(async () => (await db().t(table).toArray()).filter((r) => !(r as { deletedAt?: string | null }).deletedAt), [table]);
}

/**
 * The logbook, newest first, read once for the whole page: every screen part that needs the flights shares the same
 * list (each used to read all of them from the browser's database on its own, a heavy cost with thousands of
 * flights). Kept up to date while anything uses it; the same array until the flights change, so memos hold.
 */
let flightsNow: Flight[] | undefined;
let flightsSub: Subscription | null = null;
const flightsListeners = new Set<() => void>();
const sortKey = (f: Flight) => f.outUtc ?? f.date;
function subscribeFlights(onChange: () => void) {
  flightsListeners.add(onChange);
  if (!flightsSub)
    flightsSub = liveQuery(async () => {
      const all = await db().t("flights").toArray();
      return all.filter((f) => !f.deletedAt).sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
    }).subscribe({
      next: (list) => {
        flightsNow = list;
        flightsListeners.forEach((f) => f());
      },
      error: (e) => console.warn("flights", e),
    });
  return () => {
    flightsListeners.delete(onChange);
    // kept a moment: moving to another page unmounts one reader just before the next one mounts
    if (!flightsListeners.size)
      setTimeout(() => {
        if (flightsListeners.size) return;
        flightsSub?.unsubscribe();
        flightsSub = null;
      }, 2000);
  };
}

export function useFlights(): Flight[] | undefined {
  return useSyncExternalStore(subscribeFlights, () => flightsNow, () => undefined);
}

export function usePilot() {
  const locale = useLocale() as Locale;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    ensurePilot(locale).then(() => setReady(true));
  }, [locale]);
  return useLiveQuery(async () => {
    if (!ready) return undefined;
    const id = (await db().meta.get("pilotId"))?.value;
    return id ? db().t("pilots").get(id) : undefined;
  }, [ready]);
}

export function useTypes() {
  return useLiveQuery(() => allTypes(), []);
}

export function useToday() {
  return isoDate(new Date());
}

/** Formats minutes using the pilot's preferred display. */
export function useDuration() {
  const pilot = usePilot();
  const mode = pilot?.timeDisplay === "decimal" ? "decimal" : "hhmm";
  return (min: number | undefined | null, blankZero = false) => formatDuration(min ?? 0, mode, blankZero);
}

// one formatter per language and format: building one costs far more than using it (lists of thousands of flights)
const DATE_FORMATS = new Map<string, Intl.DateTimeFormat>();
const DEFAULT_DATE: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" };

export function useFormatDate() {
  const locale = useLocale();
  return (iso: string | undefined | null, opts: Intl.DateTimeFormatOptions = DEFAULT_DATE) => {
    if (!iso) return "";
    const d = iso.length === 10 ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
    // a date the browser cannot read (a job feed's free text, a corrupted field): nothing rather than a crash
    if (!Number.isFinite(d.getTime())) return "";
    const key = `${locale}|${JSON.stringify(opts)}`;
    let fmt = DATE_FORMATS.get(key);
    if (!fmt) DATE_FORMATS.set(key, (fmt = new Intl.DateTimeFormat(intlTag(locale), { timeZone: "UTC", ...opts })));
    return fmt.format(d);
  };
}
