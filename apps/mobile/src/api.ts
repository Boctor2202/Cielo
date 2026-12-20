/**
 * The Geardown web services, shared with the web app (Google Places, adsb.lol run server-side,
 * so no key ships in the app).
 */
import { supabase } from "./auth";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://geardown.app").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(public code: string, public status: number) {
    super(code);
  }
}

export async function api<T>(path: string): Promise<T> {
  // the pilot's sign-in when there is one (the paid services give signed-in pilots their normal limits)
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  const r = await fetch(`${API_URL}${path}`, { headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  const d = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new ApiError(d.error ?? "upstream", r.status);
  return d;
}

export type PlaceCategory = "restaurants" | "bars" | "nightlife" | "cafes" | "beaches" | "culture" | "shows" | "cinema" | "parks" | "wellness" | "shopping";
export const PLACE_CATEGORIES: PlaceCategory[] = ["restaurants", "bars", "nightlife", "cafes", "beaches", "culture", "shows", "cinema", "parks", "wellness", "shopping"];

export interface Place {
  id: string;
  name: string;
  type?: string;
  rating?: number;
  reviews?: number;
  score: number;
  address?: string;
  lat: number;
  lng: number;
  distanceM: number;
  openNow?: boolean;
  priceLevel?: number;
  mapsUrl?: string;
  /** the place's first Google photo: its resource name (fetched on demand) and who took it */
  photo?: { name: string; author?: string; authorUri?: string };
}
export interface HotelHit {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  rating?: number;
  reviews?: number;
  distanceM?: number;
  lat: number;
  lng: number;
}
export interface LiveAircraft {
  hex: string;
  r?: string;
  t?: string;
  cs?: string;
  lat: number;
  lon: number;
  alt?: number | "ground";
  gs?: number;
  trk?: number;
  vr?: number;
  sq?: string;
}
export interface Track {
  hex: string;
  r?: string;
  t?: string;
  desc?: string;
  legs: [number, number, number, number | null, number | null][][];
}

export const fmtDistance = (m?: number) => (m == null ? "" : m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`);

/**
 * A sync failure that is not a missing network, sent once per session to the admin's reports (kind "error"), with
 * the table and the server's message, so a refused row can be found without the pilot's phone.
 */
export async function reportSyncError(message: string, context: Record<string, unknown>, platform: "ios" | "android", appVersion: string, token?: string) {
  await fetch(`${API_URL}/api/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ kind: "error", message: `Sync: ${message}`.slice(0, 4000), page: "mobile/sync", platform, appVersion, context }),
  }).catch(() => undefined);
}

/** "Report a problem / idea" from the app, to the Geardown admin back office (signed-in reporter when possible). */
export async function sendReport(kind: "bug" | "idea", message: string, platform: "ios" | "android", appVersion: string, token?: string) {
  const r = await fetch(`${API_URL}/api/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ kind, message, page: "mobile", platform, appVersion }),
  });
  if (!r.ok) throw new ApiError("report", r.status);
}

/** Photos the server accepts on the profile (it refuses 400,000 characters and more). */
export const PHOTO_MAX = 380_000;

/** A picked photo as a 512 × 512 JPEG data URL light enough to sync, made by the website (the app has no resizer). */
export async function shrinkProfilePhoto(base64: string): Promise<string> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  const r = await fetch(`${API_URL}/api/profile-photo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ data: base64 }),
  });
  const d = (await r.json().catch(() => ({}))) as { dataUrl?: string; error?: string };
  if (!r.ok || !d.dataUrl) throw new ApiError(d.error ?? "upstream", r.status);
  return d.dataUrl;
}
