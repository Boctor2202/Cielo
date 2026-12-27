import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Storage from "expo-sqlite/kv-store";
import { gettingStarted } from "@cielo/core";
import { feedRosters } from "./calendarFeeds";
import { useApp } from "./state";
import { useRogerStatus } from "./roger";

/* the steps the pilot ticks on this phone (Roger asked, the tour done) and the card hidden */
export type StartFlag = "gd-start-roger" | "gd-start-tour" | "gd-start-hidden";
const listeners = new Set<() => void>();
let version = 0;
export const readStart = (k: StartFlag) => {
  try {
    return Storage.getItemSync(k) === "1";
  } catch {
    return false;
  }
};
export function markStart(k: StartFlag, on = true) {
  try {
    Storage.setItemSync(k, on ? "1" : "0");
  } catch {
    /* not kept */
  }
  version++;
  listeners.forEach((f) => f());
}
export const useStartFlags = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => version);

/** The steps of « Getting started » as this pilot sees them (Roger left out when the account does not have it). */
export function useStartSteps() {
  const { pilot, flights, balances, licenses, rosterEvents, store, session } = useApp();
  const [roger] = useRogerStatus(session?.access_token);
  const v = useStartFlags();
  const [rosterLink, setRosterLink] = useState(false);
  useEffect(() => {
    let live = true;
    void feedRosters(store).then((r) => live && setRosterLink(r.length > 0)).catch(() => undefined);
    return () => {
      live = false;
    };
    // the app's data is read again after a subscription: the link is looked up with it
  }, [store, flights, rosterEvents]);
  return useMemo(
    () =>
      gettingStarted({
        pilot,
        flights: flights.filter((f) => f.source !== "roster").length,
        balances: balances.length,
        licences: licenses.length,
        rosterLink,
        askedRoger: readStart("gd-start-roger"),
        toured: readStart("gd-start-tour"),
      }).filter((s) => s.id !== "roger" || s.done || roger?.enabled !== false),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pilot, flights, balances, licenses, rosterLink, roger?.enabled, v],
  );
}
