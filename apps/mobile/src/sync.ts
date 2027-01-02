/**
 * Cloud sync: the UI only ever talks to the LocalStore (SQLite); @cielo/sync pushes local changes
 * and pulls server changes (last-write-wins on updatedAt) every minute while signed in.
 * `startSync` is called by AppProvider when a Supabase session exists, and `stop()` on sign-out.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppState as RNAppState } from "react-native";
import { repairFlightDate, SYNC_TABLES, type Flight, type LocalStore, type Pilot } from "@cielo/core";
import { createSupabaseSync, lastPushKey, restoreLogbook, snapshotLogbook, unsyncedCount } from "@cielo/sync";
import { dropRescue, saveRescue, takeRescue } from "./rescue";
import { ensureLocalPilot, PILOT_ID_KEY, seedReferenceData } from "./db/seed";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { isExpiredToken, isNetworkError, setSyncRequester, setSyncStatus } from "./syncStatus";
import { PHOTO_MAX, reportSyncError, shrinkProfilePhoto } from "./api";

/**
 * Flights whose date was stored in another shape than YYYY-MM-DD ("19-01-04"): the server refuses them, so they
 * would never leave the phone. Their date is worked out again (from their block times when known) and saved.
 */
async function repairFlightDates(store: LocalStore): Promise<void> {
  const flights = (await store.all("flights")) as Flight[];
  const now = new Date().toISOString();
  const fixed = flights.flatMap((f) => {
    const date = repairFlightDate(f);
    return date ? [{ ...f, date, updatedAt: now }] : [];
  });
  if (fixed.length) await store.bulkPut("flights", fixed);
}

/** Rosters saved with the feeds card's display field "last" (refused by the server): stored again without it. */
async function repairRosters(store: LocalStore): Promise<void> {
  const now = new Date().toISOString();
  const bad = ((await store.all("rosters")) as unknown as Record<string, unknown>[]).filter((r) => "last" in r);
  if (bad.length) await store.bulkPut("rosters", bad.map(({ last: _last, ...r }) => ({ ...r, updatedAt: now })) as never);
}

/**
 * A profile photo saved at the phone's full resolution (before photos were made small): the server refuses it,
 * which kept the whole profile from syncing. Made 512 × 512 by the website and saved again.
 */
async function repairProfilePhoto(store: LocalStore): Promise<void> {
  const pilots = (await store.all("pilots")) as Pilot[];
  for (const p of pilots) {
    if (!p.photoDataUrl || p.photoDataUrl.length < PHOTO_MAX) continue;
    const photoDataUrl = await shrinkProfilePhoto(p.photoDataUrl);
    await store.bulkPut("pilots", [{ ...p, photoDataUrl, updatedAt: new Date().toISOString() }]);
  }
}

/** Failures already reported in this session (one report per message). */
const reported = new Set<string>();

/** Rows changed on this phone since the last successful push, per the sync watermarks. */
export async function refreshPending(store: LocalStore, pilotId: string): Promise<void> {
  let pending = 0;
  const flightIds = new Set<string>();
  for (const table of SYNC_TABLES) {
    const since = (await store.getMeta(lastPushKey(table))) ?? "1970-01-01T00:00:00.000Z";
    const rows = (await store.changedSince(table, since)) as unknown as Record<string, unknown>[];
    const mine = rows.filter((r) => (table === "pilots" ? r.id === pilotId : table === "aircraft_types" ? r.ownerPilotId === pilotId : r.pilotId === pilotId));
    // the watermark is the updatedAt of the last row pushed: that row itself is already on the server
    const waiting = mine.filter((r) => String(r.updatedAt) > since);
    pending += waiting.length;
    if (table === "flights") for (const r of waiting) flightIds.add(String(r.id));
  }
  setSyncStatus({ pending, pendingFlightIds: flightIds });
}

export interface SyncHandle {
  syncNow(): Promise<void>;
  /** Recounts what is waiting on the phone (after a local change). */
  refresh(): Promise<void>;
  stop(): void;
}

export interface StartSyncArgs {
  supabase: SupabaseClient;
  store: LocalStore;
  pilotId: string;
  onChange?: () => void;
}

/** The account the logbook on this phone belongs to (set once a sync with it has gone through). */
const OWNER_KEY = "sync.accountOwner";

/** When this phone last pushed to an account (none for a phone used only offline). */
async function lastPushed(store: LocalStore): Promise<string | null> {
  let last: string | null = null;
  // the logbook itself (the pilot's row may have been pushed under the new account already)
  for (const table of SYNC_TABLES) {
    if (table === "pilots") continue;
    const at = await store.getMeta(lastPushKey(table));
    if (at && (!last || Date.parse(at) > Date.parse(last))) last = at;
  }
  return last;
}

/**
 * Which account the phone's logbook belongs to. Recorded since this version; before, it is inferred: a phone that
 * has pushed belongs to the local pilot, unless every push predates the signed-in account (they were another
 * account's: the logbook was re-keyed to this one by mistake by an earlier version).
 */
async function ownerOf(store: LocalStore, pilotId: string, accountCreatedAt: string | undefined): Promise<string | null> {
  const recorded = await store.getMeta(OWNER_KEY);
  if (recorded) return recorded;
  const pushed = await lastPushed(store);
  if (!pushed) return null;
  if (accountCreatedAt && Date.parse(pushed) < Date.parse(accountCreatedAt)) return "another-account";
  return pilotId;
}

/** First sign-in after using the app offline: re-key local rows to the account id. */
async function adoptAccountId(store: LocalStore, localId: string, accountId: string): Promise<boolean> {
  if (localId === accountId) return false;
  const now = new Date().toISOString();
  for (const table of SYNC_TABLES) {
    const rows = (await store.all(table)) as unknown as Record<string, unknown>[];
    const changed = rows
      .filter((r) => (table === "pilots" ? r.id === localId : r.pilotId === localId))
      .map((r) => (table === "pilots" ? { ...r, id: accountId, updatedAt: now } : { ...r, pilotId: accountId, updatedAt: now }));
    if (changed.length) await store.bulkPut(table, changed as never);
  }
  await store.setMeta(PILOT_ID_KEY, accountId);
  return true;
}

export async function startSync({ supabase, store, pilotId, onChange }: StartSyncArgs): Promise<SyncHandle> {
  const { data } = await supabase.auth.getUser();
  const accountId = data.user?.id;
  if (!accountId) return { async syncNow() {}, async refresh() {}, stop() {} };
  // Another account's logbook on this phone (someone signed in with a different account): it is already on the
  // server under its own account, so the phone starts clean for this one, then pulls this account's own data.
  // Never re-key it to this account: that would mix two pilots' logbooks.
  const owner = await ownerOf(store, pilotId, data.user?.created_at);
  if (owner && owner !== accountId) {
    // what the other account had not sent yet is kept aside on this phone, restored when it signs in again here
    if ((await unsyncedCount(store, pilotId).catch(() => 0)) > 0) saveRescue(await snapshotLogbook(store, pilotId));
    await store.clear();
    await seedReferenceData(store);
    const fresh = await ensureLocalPilot(store);
    await adoptAccountId(store, fresh.id, accountId);
    await store.setMeta(OWNER_KEY, accountId);
    setSyncStatus({ pending: 0, pendingFlightIds: new Set() });
    onChange?.();
    return { async syncNow() {}, async refresh() {}, stop() {} };
  }
  if (await adoptAccountId(store, pilotId, accountId)) {
    // The pilot id changed: AppProvider reloads and calls startSync again with the account id.
    onChange?.();
    return { async syncNow() {}, async refresh() {}, stop() {} };
  }
  await repairFlightDates(store).catch(() => undefined);
  await repairProfilePhoto(store).catch(() => undefined);
  await repairRosters(store).catch(() => undefined);
  // A failed run is retried soon (10 s, 20 s, 40 s, then every minute) so flights logged without
  // network leave the phone as soon as it is back, without waiting for the next minute tick.
  let retry: ReturnType<typeof setTimeout> | null = null;
  let failures = 0;
  let stopped = false;
  let rescued = false;
  // an expired token is renewed and the sync run again at once, at most once a minute, before anything is reported
  let renewedAt = 0;
  const scheduleRetry = () => {
    if (retry || stopped) return;
    const delay = Math.min(60_000, 10_000 * 2 ** Math.min(failures - 1, 3));
    retry = setTimeout(() => {
      retry = null;
      void run();
    }, delay);
  };
  // the session could not be renewed (no network yet): nothing is lost, the next try sends everything
  const waitForNetwork = () => {
    failures++;
    setSyncStatus({ mode: "offline" });
    scheduleRetry();
  };
  const engine = createSupabaseSync({
    supabase,
    store,
    pilotId: accountId,
    onResult: (r) => {
      if (Object.values(r.pulled).some((n) => (n ?? 0) > 0)) onChange?.();
      if (r.ok) {
        failures = 0;
        // a copy of this account's logbook kept on this phone when it was signed out before everything was sent
        if (!rescued) {
          rescued = true;
          void takeRescue(accountId).then(async (copy) => {
            if (!copy) return;
            const n = await restoreLogbook(store, copy);
            dropRescue(accountId);
            if (n) {
              onChange?.();
              void run();
            }
          });
        }
        void store.setMeta(OWNER_KEY, accountId).catch(() => undefined);
        setSyncStatus({ mode: "idle", lastOkAt: r.finishedAt, lastError: undefined });
      } else {
        if (r.errors.some((e) => isExpiredToken(e.message)) && Date.now() - renewedAt > 60_000) {
          renewedAt = Date.now();
          setSyncStatus({ mode: "syncing" });
          void supabase.auth.refreshSession().then(({ error }) => (error ? waitForNetwork() : void run()), waitForNetwork);
          return;
        }
        failures++;
        const refused = r.errors.filter((e) => !isNetworkError(e.message));
        setSyncStatus({ mode: refused.length ? "error" : "offline", lastError: refused[0]?.message });
        // what the server refused reaches the admin's reports, once per message and session
        for (const e of refused) {
          const key = `${e.table}:${e.phase}:${e.message.replace(/[0-9a-f-]{36}/g, ":id")}`;
          if (reported.has(key)) continue;
          reported.add(key);
          void supabase.auth.getSession().then(({ data: s }) => {
            // no session yet: the refusal only says so, it is not worth a report
            if (!s.session && isExpiredToken(e.message)) {
              reported.delete(key);
              return;
            }
            void reportSyncError(`${e.table} ${e.phase}: ${e.message}`, { table: e.table, phase: e.phase, failures }, Platform.OS === "android" ? "android" : "ios", Constants.expoConfig?.version ?? "", s.session?.access_token);
          });
        }
        scheduleRetry();
      }
      void refreshPending(store, accountId).catch(() => undefined);
    },
  });
  const run = async () => {
    setSyncStatus({ mode: "syncing" });
    try {
      await engine.syncNow();
    } catch (e) {
      failures++;
      setSyncStatus({ mode: isNetworkError(e instanceof Error ? e.message : String(e)) ? "offline" : "error" });
      scheduleRetry();
    }
  };
  setSyncRequester(() => void run());
  // back in the app (often: back on the ground with network): sync at once
  const appState = RNAppState.addEventListener("change", (s) => {
    if (s === "active") void run();
  });
  await refreshPending(store, accountId).catch(() => undefined);
  engine.start(60_000);
  return {
    syncNow: run,
    refresh: () => refreshPending(store, accountId),
    stop: () => {
      stopped = true;
      if (retry) clearTimeout(retry);
      appState.remove();
      setSyncRequester(null);
      engine.stop();
    },
  };
}
