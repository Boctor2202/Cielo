import { useSyncExternalStore } from "react";

/**
 * What the pilot sees of the cloud sync: whether this phone is signed in, syncing, offline or in error,
 * when it last reached the server, and which changes are still waiting on the phone.
 */
export type SyncMode = "local" | "idle" | "syncing" | "offline" | "error";

export interface SyncStatus {
  mode: SyncMode;
  lastOkAt?: string;
  /** rows changed on this phone and not yet on the server */
  pending: number;
  /** flights among them, to mark them in the logbook */
  pendingFlightIds: ReadonlySet<string>;
  /** the last failure's message, when the server refused something (not a missing network) */
  lastError?: string;
}

let status: SyncStatus = { mode: "local", pending: 0, pendingFlightIds: new Set() };
const listeners = new Set<() => void>();
let requester: (() => void) | null = null;

export function setSyncStatus(patch: Partial<SyncStatus>): void {
  status = { ...status, ...patch };
  for (const l of listeners) l();
}

export function getSyncStatus(): SyncStatus {
  return status;
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}

/** Registered by the running sync; the badge calls it to sync now. */
export function setSyncRequester(fn: (() => void) | null): void {
  requester = fn;
}
export function requestSync(): void {
  requester?.();
}

/** A failed request with no answer from the server: no network, not a server-side refusal. */
export function isNetworkError(message: string): boolean {
  // a statement timeout or a refused row is the server answering, not the network missing
  if (/statement timeout|violates|constraint|permission denied|row-level security|\(row [0-9a-f-]+\)/i.test(message)) return false;
  // a request that got no answer arrives as "Error: …" with the phone's own words, in its language ("La requête a
  // expiré."); what the server or the phone's database says comes without that prefix
  if (/^(Type|Fetch|Abort)?Error: /.test(message)) return true;
  return /network|fetch|timed? ?out|offline|internet|connection|abort/i.test(message);
}

/**
 * The server refused the token: expired, or the phone's clock is off so the app still believed it valid. "permission
 * denied for table": the request left with no session at all, while the expired one was still being renewed.
 */
export const isExpiredToken = (message: string) => /jwt expired|invalid jwt|PGRST30[13]|token is expired|permission denied for table/i.test(message);
