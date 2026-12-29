/**
 * @cielo/sync — offline-first, last-write-wins sync between a LocalStore
 * (IndexedDB on web, SQLite on mobile) and Supabase.
 *
 * For each table of SYNC_TABLES:
 *   1. push: local rows with updatedAt after meta `lastPush:<table>` are upserted
 *      (rowToDb). The server keeps the newest version (cielo_lww_guard trigger).
 *   2. pull: server rows with updated_at at/after meta `lastPull:<table>` are fetched
 *      (keyset pagination on (updated_at, id)) and written locally when they are
 *      newer than the local copy (updatedAt comparison). The watermark row itself is
 *      re-read (>=) so a run interrupted inside a group of equal timestamps loses nothing;
 *      the LWW comparison makes that re-read a no-op.
 *
 * Never throws: network/server failures are reported in SyncResult.errors and the
 * watermarks only advance over what actually succeeded, so the next run resumes.
 */
import { PILOT_DIRTY_KEY, rowFromDb, rowToDb, SYNC_TABLES, type LocalStore, type SyncedRecord, type TableMap, type TableName } from "@cielo/core";
import type { SupabaseClient } from "@supabase/supabase-js";

export type SyncPhase = "push" | "pull";

export interface SyncError {
  table: TableName;
  phase: SyncPhase;
  message: string;
}

export interface SyncResult {
  ok: boolean;
  startedAt: string;
  finishedAt: string;
  pushed: Partial<Record<TableName, number>>;
  pulled: Partial<Record<TableName, number>>;
  errors: SyncError[];
}

export interface SupabaseSyncOptions {
  /** A supabase-js client signed in as the pilot (RLS scopes every query). */
  supabase: Pick<SupabaseClient, "from">;
  store: LocalStore;
  pilotId: string;
  /** Tables to sync, in order. Defaults to SYNC_TABLES. */
  tables?: TableName[];
  /** Rows per upsert request (rows can carry data URLs). Default 100. */
  pushBatchSize?: number;
  /** Rows per pull page. Default 500. */
  pullPageSize?: number;
  /** Minimum time between two full comparisons of a table with the server. Default 6 h. */
  reconcileEveryMs?: number;
  /** Called after every sync run (manual or scheduled). */
  onResult?: (result: SyncResult) => void;
}

export interface SupabaseSync {
  syncNow(): Promise<SyncResult>;
  /** Syncs now, then every intervalMs (default 60 s). Calling start twice restarts the timer. */
  start(intervalMs?: number): void;
  stop(): void;
}

const EPOCH = "1970-01-01T00:00:00.000Z";
export const lastPushKey = (t: TableName) => `lastPush:${t}`;
export const lastPullKey = (t: TableName) => `lastPull:${t}`;
export const lastReconcileKey = (t: TableName) => `lastReconcile:${t}`;

type AnyRow = SyncedRecord & Record<string, unknown>;

/** Instant comparison that tolerates both "…000Z" and Postgres "…+00:00" / microsecond forms. */
function time(iso: string | null | undefined): number {
  if (!iso) return Number.NEGATIVE_INFINITY;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
}

/** Postgres returns timestamptz as "2026-11-10T08:35:00.123456+00:00"; local rows use toISOString(). */
function normalizeTimestamps(row: Record<string, unknown>): Record<string, unknown> {
  for (const [k, v] of Object.entries(row)) {
    if (typeof v === "string" && (k.endsWith("At") || k.endsWith("Utc"))) {
      const t = Date.parse(v);
      if (!Number.isNaN(t)) row[k] = new Date(t).toISOString();
    }
  }
  return row;
}

function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}

/** Whether a local row belongs to this pilot and may be pushed (RLS would reject the others). */
function isPushable(table: TableName, row: AnyRow, pilotId: string): boolean {
  switch (table) {
    case "pilots":
      return row.id === pilotId;
    case "aircraft_types":
      // Public reference rows (ownerPilotId null) are read-only for clients.
      return row.ownerPilotId === pilotId;
    case "flight_revisions":
      // entries the server wrote (a signature by link, a correction): brought to the device, never sent back (refused)
      return row.pilotId === pilotId && row.source !== "server";
    default:
      return row.pilotId === pilotId;
  }
}

/** Quotes a value for a PostgREST logic tree (or=(...)). */
const pgrstQuote = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

export function createSupabaseSync(options: SupabaseSyncOptions): SupabaseSync {
  const { supabase, store, pilotId, onResult } = options;
  const tables = options.tables ?? SYNC_TABLES;
  const pushBatchSize = options.pushBatchSize ?? 100;
  const pullPageSize = options.pullPageSize ?? 500;
  const reconcileEveryMs = options.reconcileEveryMs ?? 6 * 3600_000;
  const reconcilePageSize = 1000;

  let inFlight: Promise<SyncResult> | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  /**
   * The profile: only the fields changed on this device are sent (see PILOT_DIRTY_KEY), then the merged row is
   * read back. A device that never pushed its profile (no list yet) sends the whole row once.
   */
  async function pushPilot(): Promise<number> {
    const since = (await store.getMeta(lastPushKey("pilots"))) ?? EPOCH;
    const row = ((await store.changedSince("pilots", since)) as unknown as AnyRow[]).find((r) => r.id === pilotId);
    if (!row) return 0;
    const raw = await store.getMeta(PILOT_DIRTY_KEY);
    const fields = raw ? (JSON.parse(raw) as string[]) : undefined;
    let pushed = 0;
    if (!fields || fields.length) {
      const full = rowToDb(row);
      let payload: Record<string, unknown>;
      if (fields) payload = Object.fromEntries(Object.entries(full).filter(([k]) => k === "id" || k === "updated_at" || fields.some((f) => rowToDb({ [f]: null })[k] !== undefined)));
      else {
        // without a list (first push from this device: a new install, a new browser, first sign-in) the local row
        // holds the app's starting values (PIC by default, ...): the account's own settings are kept, only what the
        // account lacks is filled in, and empty values never wipe the server's
        const { data: held } = await supabase.from("pilots").select("*").eq("id", pilotId).limit(1);
        const server = Array.isArray(held) && held[0] ? (held[0] as Record<string, unknown>) : undefined;
        const empty = (v: unknown) => v === null || v === undefined || v === "";
        payload = Object.fromEntries(Object.entries(full).filter(([k, v]) => k === "id" || (!empty(v) && (!server || empty(server[k])))));
        if (server && Object.keys(payload).length > 1) payload.updated_at = full.updated_at;
        if (server && Object.keys(payload).length <= 1) payload = {};
      }
      if (Object.keys(payload).length) {
        const { error } = await supabase.from("pilots").upsert([payload], { onConflict: "id" });
        if (error) throw error;
        pushed = 1;
      }
    }
    // fields changed while the push was in flight stay listed
    const now = await store.getMeta(PILOT_DIRTY_KEY);
    const left = fields ? (now ? (JSON.parse(now) as string[]) : []).filter((f) => !fields.includes(f)) : [];
    await store.setMeta(PILOT_DIRTY_KEY, JSON.stringify(left));
    let mark = String(row.updatedAt);
    // the server row now merges every device's changes: bring it back whole
    const { data } = await supabase.from("pilots").select("*").eq("id", pilotId).limit(1);
    const merged = Array.isArray(data) && data[0] ? (normalizeTimestamps(rowFromDb<Record<string, unknown>>(data[0] as Record<string, unknown>)) as AnyRow) : undefined;
    if (merged) {
      await store.bulkPut("pilots", [{ ...row, ...merged } as never]);
      if (time(String(merged.updatedAt)) > time(mark)) mark = String(merged.updatedAt);
    }
    await store.setMeta(lastPushKey("pilots"), mark);
    return pushed;
  }

  async function pushTable(table: TableName): Promise<number> {
    const since = (await store.getMeta(lastPushKey(table))) ?? EPOCH;
    const changed = (await store.changedSince(table, since)) as unknown as AnyRow[];
    const rows = changed
      .filter((r) => isPushable(table, r, pilotId))
      .sort((a, b) => time(a.updatedAt) - time(b.updatedAt));

    let pushed = 0;
    let watermark: string | undefined;
    // the first row the server refused: the batches after it are still sent, the run reports it at the end
    let refused: { error: unknown; id: string } | null = null;
    for (let i = 0; i < rows.length; i += pushBatchSize) {
      const batch = rows.slice(i, i + pushBatchSize);
      // columns the server requires (NOT NULL with a default) that older local rows may lack
      const payload = batch.map(rowToDb).map((r) => (table === "roster_events" ? { ...r, tentative: r.tentative === true } : r));
      const { error } = await supabase.from(table).upsert(payload, { onConflict: "id", defaultToNull: false });
      if (error) {
        // One bad row must not keep the others on the device: send the batch row by row, then report the failure.
        // The watermark stays before the first failed row, so it is retried next run (with the rows after it, which
        // the server takes again as the same version).
        let firstFailure: { error: unknown; id: string } | null = null;
        for (let j = 0; j < payload.length; j++) {
          const one = await supabase.from(table).upsert([payload[j]!], { onConflict: "id", defaultToNull: false });
          if (one.error) firstFailure ??= { error: one.error, id: String(batch[j]!.id) };
          else {
            pushed++;
            if (!firstFailure && !refused) watermark = batch[j]!.updatedAt;
          }
        }
        if (watermark && time(watermark) > time(since)) await store.setMeta(lastPushKey(table), watermark);
        // the next batches are sent all the same: one refused row must not hold back the hundreds after it
        refused ??= firstFailure;
        continue;
      }
      pushed += batch.length;
      if (!refused) watermark = batch[batch.length - 1]!.updatedAt;
    }
    // Only move forward (changedSince may return rows we filtered out).
    if (watermark && time(watermark) > time(since)) await store.setMeta(lastPushKey(table), watermark);
    if (refused) throw new Error(`${errorMessage(refused.error)} (row ${refused.id})`);
    return pushed;
  }

  async function pullTable(table: TableName): Promise<number> {
    const since = (await store.getMeta(lastPullKey(table))) ?? EPOCH;
    // Cursor = raw server values of the last row seen, so microsecond timestamps compare exactly.
    let cursor: { updatedAt: string; id: string } | null = null;
    let pulled = 0;

    for (;;) {
      let query = supabase.from(table).select("*");
      if (table === "pilots") query = query.eq("id", pilotId);
      else if (table !== "aircraft_types") query = query.eq("pilot_id", pilotId); // aircraft_types: public + own (RLS)
      query = cursor
        ? query.or(
          `updated_at.gt.${pgrstQuote(cursor.updatedAt)},and(updated_at.eq.${pgrstQuote(cursor.updatedAt)},id.gt.${pgrstQuote(cursor.id)})`,
        )
        : query.gte("updated_at", since);

      const { data, error } = await query
        .order("updated_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(pullPageSize);
      if (error) throw error;
      const page = (data ?? []) as Record<string, unknown>[];
      if (page.length === 0) break;

      const newer: AnyRow[] = [];
      for (const raw of page) {
        const remote = normalizeTimestamps(rowFromDb<Record<string, unknown>>(raw)) as AnyRow;
        const local = (await store.get(table, remote.id)) as unknown as AnyRow | undefined;
        if (!local || time(remote.updatedAt) > time(local.updatedAt)) newer.push(remote);
      }
      if (newer.length) await store.bulkPut(table, newer as unknown as TableMap[typeof table][]);
      pulled += newer.length;

      const last = page[page.length - 1]!;
      const next = { updatedAt: String(last.updated_at), id: String(last.id) };
      if (cursor && next.updatedAt === cursor.updatedAt && next.id === cursor.id) {
        throw new Error("pagination did not advance");
      }
      cursor = next;
      // Persist after every page so an interrupted pull resumes where it stopped.
      await store.setMeta(lastPullKey(table), cursor.updatedAt);
      if (page.length < pullPageSize) break;
    }
    return pulled;
  }

  /**
   * The full check behind the watermarks: every row id of this pilot on the server is compared with the device.
   * A row the device holds and the server does not (pushed while its watermark had already moved past it, a
   * device clock behind, a push that failed once) is sent again, whatever its updatedAt; a row the server holds
   * newer, or the device lacks, is brought back. Runs at most every RECONCILE_EVERY_MS per table.
   */
  async function reconcileTable(table: TableName): Promise<{ pushed: number; pulled: number }> {
    const key = lastReconcileKey(table);
    const last = await store.getMeta(key);
    if (last && Date.now() - time(last) < reconcileEveryMs) return { pushed: 0, pulled: 0 };
    const server = new Map<string, string>();
    let after = "";
    for (;;) {
      let query = supabase.from(table).select("id, updated_at").eq("pilot_id", pilotId);
      if (after) query = query.gt("id", after);
      const { data, error } = await query.order("id", { ascending: true }).limit(reconcilePageSize);
      if (error) throw error;
      const page = (data ?? []) as { id: string; updated_at: string }[];
      for (const r of page) server.set(String(r.id), String(r.updated_at));
      if (page.length < reconcilePageSize) break;
      const next = String(page[page.length - 1]!.id);
      if (next === after) throw new Error("pagination did not advance");
      after = next;
    }
    const local = ((await store.all(table)) as unknown as AnyRow[]).filter((r) => r.pilotId === pilotId);
    const localIds = new Set(local.map((r) => r.id));
    const toPush = local.filter((r) => {
      if (!isPushable(table, r, pilotId)) return false;
      const s = server.get(r.id);
      return s === undefined || time(r.updatedAt) > time(s);
    });
    let pushed = 0;
    for (let i = 0; i < toPush.length; i += pushBatchSize) {
      const payload = toPush.slice(i, i + pushBatchSize).map(rowToDb);
      const { error } = await supabase.from(table).upsert(payload, { onConflict: "id", defaultToNull: false });
      if (error) throw error;
      pushed += payload.length;
    }
    const byId = new Map(local.map((r) => [r.id, r]));
    const toPull = [...server.entries()].filter(([id, u]) => !localIds.has(id) || time(u) > time(byId.get(id)!.updatedAt)).map(([id]) => id);
    let pulled = 0;
    for (let i = 0; i < toPull.length; i += 100) {
      const { data, error } = await supabase.from(table).select("*").in("id", toPull.slice(i, i + 100));
      if (error) throw error;
      const rows = ((data ?? []) as Record<string, unknown>[]).map((raw) => normalizeTimestamps(rowFromDb<Record<string, unknown>>(raw)) as AnyRow);
      if (rows.length) await store.bulkPut(table, rows as unknown as TableMap[typeof table][]);
      pulled += rows.length;
    }
    await store.setMeta(key, new Date().toISOString());
    return { pushed, pulled };
  }

  /**
   * Columns the server owns (the database refuses client changes to them): the subscription and the start of the trial. A client that
   * pushes its profile keeps its own updated_at, so a plain pull would never bring the server value back.
   * Re-read them after each sync and patch the local profile without touching updatedAt.
   */
  async function refreshServerOwned(): Promise<void> {
    if (!tables.includes("pilots")) return;
    const { data, error } = await supabase
      .from("pilots")
      .select("subscription_tier, subscription_source, subscription_expires_at, trial_started_at")
      .eq("id", pilotId)
      .limit(1);
    if (error || !Array.isArray(data) || !data[0]) return;
    const row = data[0] as Record<string, unknown>;
    const local = (await store.get("pilots", pilotId)) as unknown as AnyRow | undefined;
    if (!local) return;
    const next = {
      subscriptionTier: (row.subscription_tier as string) ?? "free",
      subscriptionSource: (row.subscription_source as string | null) ?? null,
      subscriptionExpiresAt: row.subscription_expires_at ? new Date(String(row.subscription_expires_at)).toISOString() : null,
      trialStartedAt: row.trial_started_at ? new Date(String(row.trial_started_at)).toISOString() : null,
    };
    const prev = local as unknown as Record<string, unknown>;
    const changed =
      prev.subscriptionTier !== next.subscriptionTier ||
      (prev.subscriptionSource ?? null) !== next.subscriptionSource ||
      (prev.subscriptionExpiresAt ? new Date(String(prev.subscriptionExpiresAt)).toISOString() : null) !== next.subscriptionExpiresAt ||
      (prev.trialStartedAt ? new Date(String(prev.trialStartedAt)).toISOString() : null) !== next.trialStartedAt;
    if (changed) await store.bulkPut("pilots", [{ ...local, ...next } as never]);
  }

  async function run(): Promise<SyncResult> {
    const startedAt = new Date().toISOString();
    const result: SyncResult = { ok: true, startedAt, finishedAt: startedAt, pushed: {}, pulled: {}, errors: [] };

    for (const table of tables) {
      try {
        result.pushed[table] = table === "pilots" ? await pushPilot() : await pushTable(table);
      } catch (e) {
        result.errors.push({ table, phase: "push", message: errorMessage(e) });
      }
      try {
        result.pulled[table] = await pullTable(table);
      } catch (e) {
        result.errors.push({ table, phase: "pull", message: errorMessage(e) });
      }
      if (table === "pilots" || table === "aircraft_types" || result.errors.some((e) => e.table === table)) continue;
      try {
        const r = await reconcileTable(table);
        result.pushed[table] = (result.pushed[table] ?? 0) + r.pushed;
        result.pulled[table] = (result.pulled[table] ?? 0) + r.pulled;
      } catch (e) {
        result.errors.push({ table, phase: "push", message: errorMessage(e) });
      }
    }

    try {
      await refreshServerOwned();
    } catch (e) {
      result.errors.push({ table: "pilots", phase: "pull", message: errorMessage(e) });
    }

    result.ok = result.errors.length === 0;
    result.finishedAt = new Date().toISOString();
    try {
      onResult?.(result);
    } catch {
      // a faulty listener must not break sync
    }
    return result;
  }

  function syncNow(): Promise<SyncResult> {
    // Coalesce concurrent calls (timer + manual "sync now" button).
    if (!inFlight) inFlight = run().finally(() => { inFlight = null; });
    return inFlight;
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function start(intervalMs = 60_000) {
    stop();
    void syncNow();
    timer = setInterval(() => void syncNow(), intervalMs);
  }

  return { syncNow, start, stop };
}
export * from "./rescue";
