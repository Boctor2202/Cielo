import { useSyncExternalStore } from "react";
import { Appearance } from "react-native";
import Storage from "expo-sqlite/kv-store";
import { ACCENT_COLORS, ACCENT_IDS, DARK_GROUND_IDS, LIGHT_GROUND_IDS, cleanLook, type AccentColor, type DarkGround, type LightGround, type Look } from "@cielo/core";

/** The pilot's theme choice, kept on this device. Dark unless they pick otherwise. */
export type ThemePref = "dark" | "light" | "system";
const KEY = "appearance.theme";

export function loadThemePref(): ThemePref {
  try {
    const v = Storage.getItemSync(KEY);
    return v === "light" || v === "system" ? v : "dark";
  } catch {
    return "dark";
  }
}

/*
 * The scheme the app shows, kept here rather than read from useColorScheme(): React Native does not tell its
 * listeners when an override is removed, so "follow the iPhone" stayed on the forced scheme until the next
 * system change. Here the system scheme is read again from the native side once the override is gone.
 */
let pref: ThemePref = "dark";
let scheme: "light" | "dark" = "dark";
const listeners = new Set<() => void>();
const set = (s: "light" | "dark") => {
  if (s === scheme) return;
  scheme = s;
  listeners.forEach((f) => f());
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const native = (): "light" | "dark" | null => {
  try {
    const m = require("react-native/Libraries/Utilities/NativeAppearance").default as { getColorScheme?: () => string | null } | null;
    const v = m?.getColorScheme?.();
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
};
Appearance.addChangeListener(({ colorScheme }) => {
  if (pref === "system" && (colorScheme === "light" || colorScheme === "dark")) set(colorScheme);
});

/** Forces the app's colour scheme (native alerts and pickers follow too); "system" follows the iPhone. */
export function applyThemePref(p: ThemePref): void {
  pref = p;
  prefListeners.forEach((f) => f());
  try {
    Appearance.setColorScheme(p === "system" ? "auto" : p);
  } catch {
    try {
      Appearance.setColorScheme(p === "system" ? ("unspecified" as never) : p);
    } catch {
      /* older runtimes: keep following the system */
    }
  }
  if (p !== "system") return set(p);
  // the window drops the override asynchronously: read the iPhone's scheme once it has
  const read = () => {
    if (pref !== "system") return;
    const s = native() ?? Appearance.getColorScheme();
    if (s === "light" || s === "dark") set(s);
  };
  read();
  setTimeout(read, 150);
  setTimeout(read, 600);
}

export function setThemePref(p: ThemePref): void {
  try {
    Storage.setItemSync(KEY, p);
  } catch {
    // not persisted: still applied for this session
  }
  applyThemePref(p);
}

const prefListeners = new Set<() => void>();
/** The theme the pilot chose (follows a change made elsewhere, such as Roger). */
export function useThemePref(): ThemePref {
  return useSyncExternalStore(
    (f) => (prefListeners.add(f), () => void prefListeners.delete(f)),
    () => pref,
  );
}

/** The scheme the app is shown in. */
export function useScheme(): "light" | "dark" {
  return useSyncExternalStore(
    (f) => (listeners.add(f), () => void listeners.delete(f)),
    () => scheme,
  );
}

/*
 * The pilot's colours: the accent used across the app (buttons, active tab, bars, chips, the glow of the backdrop)
 * and a background for each mode. Kept on this device for an instant start, and on the account so they follow the
 * pilot to the website (see useLookSync).
 */
export type AccentId = AccentColor;
export type BackdropId = DarkGround;
export type LightBackdropId = LightGround;
export const ACCENTS = ACCENT_COLORS;
export const BACKDROPS: BackdropId[] = DARK_GROUND_IDS;
export const LIGHT_BACKDROPS: LightBackdropId[] = LIGHT_GROUND_IDS;

const ACCENT_KEY = "appearance.accent";
const BACKDROP_KEY = "appearance.backdrop";
const LIGHT_KEY = "appearance.light";
const read = <T extends string>(key: string, ok: readonly T[], fallback: T): T => {
  try {
    const v = Storage.getItemSync(key);
    return v && (ok as readonly string[]).includes(v) ? (v as T) : fallback;
  } catch {
    return fallback;
  }
};
let look = {
  accent: read<AccentId>(ACCENT_KEY, ACCENT_IDS, "emerald"),
  backdrop: read<BackdropId>(BACKDROP_KEY, BACKDROPS, "midnight"),
  light: read<LightBackdropId>(LIGHT_KEY, LIGHT_BACKDROPS, "pearl"),
};
const lookListeners = new Set<() => void>();
const saveLook = (next: typeof look, key: string, value: string) => {
  if (next.accent === look.accent && next.backdrop === look.backdrop && next.light === look.light) return;
  look = next;
  try {
    Storage.setItemSync(key, value);
  } catch {
    // not persisted: still applied for this session
  }
  lookListeners.forEach((f) => f());
};
export const setAccent = (a: AccentId) => saveLook({ ...look, accent: a }, ACCENT_KEY, a);
export const setBackdrop = (b: BackdropId) => saveLook({ ...look, backdrop: b }, BACKDROP_KEY, b);
export const setLightBackdrop = (b: LightBackdropId) => saveLook({ ...look, light: b }, LIGHT_KEY, b);

/** The accent and the two backgrounds the pilot chose. */
export function useLook(): { accent: AccentId; backdrop: BackdropId; light: LightBackdropId } {
  return useSyncExternalStore(
    (f) => (lookListeners.add(f), () => void lookListeners.delete(f)),
    () => look,
  );
}

/** The whole look as the account keeps it. */
export const currentLook = (): Look => ({ theme: pref, accent: look.accent, dark: look.backdrop, light: look.light });

/** A look from the account, applied here (nothing that is already so is written again). */
export function applyLook(l: Look) {
  const c = cleanLook(l);
  if (c.accent) setAccent(c.accent);
  if (c.dark) setBackdrop(c.dark);
  if (c.light) setLightBackdrop(c.light);
  if (c.theme && c.theme !== pref) setThemePref(c.theme);
}

/** Any change of the look (theme, accent, backgrounds), for saving it on the account. */
export function onLookChange(f: () => void): () => void {
  lookListeners.add(f);
  prefListeners.add(f);
  return () => {
    lookListeners.delete(f);
    prefListeners.delete(f);
  };
}
