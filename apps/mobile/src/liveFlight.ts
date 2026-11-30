import * as Location from "expo-location";
import { nearestAirport, type Aircraft, type Flight, type LiveFlight, type Pilot, type RosterEvent } from "@cielo/core";
import type { SqliteStore } from "./db/sqliteStore";
import { airports } from "./airports";

/** The flight in progress, kept on the phone (the app can be closed, the phone restarted). */
const KEY = "liveFlight";

export async function loadLive(store: SqliteStore): Promise<LiveFlight | null> {
  try {
    const v = await store.getMeta(KEY);
    return v ? (JSON.parse(v) as LiveFlight) : null;
  } catch {
    return null;
  }
}

export async function saveLive(store: SqliteStore, f: LiveFlight | null): Promise<void> {
  await store.setMeta(KEY, f ? JSON.stringify(f) : "");
}

/**
 * A new flight in progress, prepared from the roster (a flight duty within 4 hours of now) and the last flight:
 * departure, arrival, aircraft and flight number when known.
 */
export function prepareLive(o: { flights: Flight[]; aircraft: Aircraft[]; rosterEvents: RosterEvent[]; pilot: Pilot }, now = Date.now()): LiveFlight {
  const duty = o.rosterEvents
    .filter((e) => !e.deletedAt && e.kind === "FLIGHT" && !e.flightId && Math.abs(Date.parse(e.startUtc) - now) < 4 * 3600_000)
    .sort((a, b) => Math.abs(Date.parse(a.startUtc) - now) - Math.abs(Date.parse(b.startUtc) - now))[0];
  const last = o.flights.find((x) => !x.isFstd && !x.deletedAt);
  const reg = duty?.aircraftReg?.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const ac =
    (reg && o.aircraft.find((a) => !a.deletedAt && a.registration.toUpperCase().replace(/[^A-Z0-9]/g, "") === reg)) ||
    (last?.aircraftId ? o.aircraft.find((a) => a.id === last.aircraftId) : undefined);
  return {
    startedAt: new Date(now).toISOString(),
    depIcao: duty?.depIcao ?? last?.arrIcao ?? o.pilot.homeBaseIcao ?? undefined,
    depFrom: duty?.depIcao ? "roster" : "last",
    arrIcao: duty?.arrIcao,
    arrFrom: duty?.arrIcao ? "roster" : undefined,
    aircraftId: ac?.id ?? null,
    registration: ac?.registration ?? duty?.aircraftReg,
    flightNumber: duty?.flightNumber,
    rosterEventId: duty?.id,
  };
}

export type HereResult =
  | { status: "ok"; icao: string; km: number }
  /** a position, but no airport within reach: the nearest one and how far */
  | { status: "far"; nearest?: string; km?: number }
  | { status: "denied"; canAskAgain: boolean }
  | { status: "unavailable" };

/** Asks for the position once (iOS shows its question the first time only). */
export async function locationAllowed(): Promise<{ granted: boolean; canAskAgain: boolean }> {
  try {
    const p = await Location.requestForegroundPermissionsAsync();
    return { granted: p.granted, canAskAgain: p.canAskAgain };
  } catch {
    return { granted: false, canAskAgain: false };
  }
}

/**
 * The airport the phone is at, read once (never tracked), with what happened when there is none: position
 * refused, no fix in time, or no airport within 6 km (then the nearest one, for the pilot to see why).
 */
export async function airportHere(): Promise<HereResult> {
  const perm = await locationAllowed();
  if (!perm.granted) return { status: "denied", canAskAgain: perm.canAskAgain };
  try {
    const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000, requiredAccuracy: 3000 });
    const pos =
      last ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((r) => setTimeout(() => r(null), 10_000)),
      ]));
    if (!pos) return { status: "unavailable" };
    const { latitude, longitude } = pos.coords;
    const list = airports().list;
    const here = nearestAirport(list, latitude, longitude);
    if (here) return { status: "ok", icao: here.icao, km: distanceKm(latitude, longitude, here.lat, here.lon) };
    const near = nearestAirport(list, latitude, longitude, 300);
    return { status: "far", nearest: near?.icao, km: near ? distanceKm(latitude, longitude, near.lat, near.lon) : undefined };
  } catch {
    return { status: "unavailable" };
  }
}

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLon - aLon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
