import type { Flight, FlightRevision } from "./types";

/**
 * A flight deleted for good from the trash. It cannot be erased from the account outright: another phone or
 * browser that still holds it would send it back at its next sync. It stays as a marker instead, with its
 * remarks and names cleared, its deletion date set to this value, and it no longer shows anywhere.
 */
export const PURGED_AT = "1970-01-01T00:00:00.000Z";

export const isPurged = (f: Pick<Flight, "deletedAt">) => !!f.deletedAt && f.deletedAt.startsWith("1970-");

/** In the trash: deleted, not deleted for good. */
export const inTrash = (f: Pick<Flight, "deletedAt">) => !!f.deletedAt && !isPurged(f);

/** The flight as kept once deleted for good. */
export function purgedFlight<F extends Flight>(f: F, now: string): F {
  return { ...f, deletedAt: PURGED_AT, updatedAt: now, remarks: undefined, picName: undefined, crew: [] };
}

/** A change history entry of a flight deleted for good: emptied and deleted with it. */
export function purgedRevision<R extends FlightRevision>(r: R, now: string): R {
  return { ...r, changes: [], deletedAt: r.deletedAt ?? now, updatedAt: now };
}
