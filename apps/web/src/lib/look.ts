"use client";

import { useEffect, useRef } from "react";
import { cleanLook, lookColors, sameLook, type Look } from "@cielo/core";
import { applyTheme, themePref } from "./theme";

/**
 * The look of the app pages (accent, backgrounds), the same as on the iPhone and kept on the pilot's account.
 * Written as a small style sheet for the dark and the light theme, active while <html> carries data-look (set by
 * the app shell, so the public pages keep the house colours). The theme itself stays in theme.ts.
 */
const KEY = "cielo-look";
const STYLE_ID = "cielo-look";

export function storedLook(): Look {
  try {
    return { ...cleanLook(JSON.parse(localStorage.getItem(KEY) ?? "{}")), theme: themePref() };
  } catch {
    return { theme: themePref() };
  }
}

/** The style sheet of a look: the colour tokens of each theme. */
export function lookCss(look: Look): string {
  const rule = (mode: "dark" | "light") => {
    // the site's own light colours (globals.css) stand in for "pearl", the default light background
    const pearl = mode === "light" && (!look.light || look.light === "pearl");
    const k = { ...lookColors(look, mode), ...(pearl ? { bg: "#f5f8fc", surface: "#ffffff", surface2: "#e9f0f8", border: "#d3dfec" } : {}) };
    const defaultAccent = !look.accent || look.accent === "emerald";
    const strong = defaultAccent ? (mode === "dark" ? "#4ade80" : "#166534") : k.accent;
    return `html[data-look][data-theme="${mode}"]{--bg:${k.bg};--surface:${k.surface};--surface-2:${k.surface2};--border:${k.border};--text:${k.text};--muted:${k.muted};--accent:${k.accent};--accent-strong:${strong};--accent-contrast:${k.onAccent}}`;
  };
  // the light theme is the page's default (no data-theme="dark")
  return rule("dark") + rule("light").replace('html[data-look][data-theme="light"]', 'html[data-look]:not([data-theme="dark"])');
}

function writeStyle(look: Look) {
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement("style");
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  el.textContent = lookCss(look);
  // the same sheet for the script that runs before paint on the next visit
  try {
    localStorage.setItem("cielo-look-css", el.textContent);
  } catch {
    /* the next visit starts with the house colours, then this look */
  }
}

const listeners = new Set<() => void>();
/** Applies a look in this browser (theme included) and keeps it for the next visit. */
export function applyLook(look: Look) {
  const c = cleanLook(look);
  try {
    localStorage.setItem(KEY, JSON.stringify({ accent: c.accent, dark: c.dark, light: c.light }));
  } catch {
    /* applied for this visit */
  }
  if (c.theme && c.theme !== themePref()) applyTheme(c.theme);
  writeStyle(c);
  listeners.forEach((f) => f());
}
export function onLookChange(f: () => void): () => void {
  listeners.add(f);
  window.addEventListener("cielo-theme", f);
  return () => {
    listeners.delete(f);
    window.removeEventListener("cielo-theme", f);
  };
}

/**
 * In the app shell: the look shown on the app pages, and kept in step with the account (a look saved from the
 * iPhone is applied here, a change made here is saved; an account with no look yet takes this browser's).
 */
export function useAppLook(pilot: { id?: string; appearance?: unknown } | undefined, save: (look: Look) => Promise<unknown>) {
  useEffect(() => {
    document.documentElement.dataset.look = "1";
    writeStyle(storedLook());
    return () => {
      delete document.documentElement.dataset.look;
    };
  }, []);

  const saved = pilot?.appearance ? cleanLook(pilot.appearance) : null;
  // "system" was saved for accounts that never chose a theme: it does not replace this browser's theme (dark by default)
  if (saved?.theme === "system") delete saved.theme;
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const saveRef = useRef(save);
  saveRef.current = save;
  const key = saved ? JSON.stringify(saved) : "";
  useEffect(() => {
    if (saved && !sameLook({ ...storedLook(), ...saved }, storedLook())) applyLook({ ...storedLook(), ...saved });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const hasPilot = !!pilot?.id;
  useEffect(() => {
    if (!hasPilot) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const push = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const now = storedLook();
        if (savedRef.current && sameLook({ ...now, ...savedRef.current }, now)) return;
        void saveRef.current(now).catch(() => undefined);
      }, 800);
    };
    if (!savedRef.current) push();
    const off = onLookChange(push);
    return () => {
      off();
      if (timer) clearTimeout(timer);
    };
  }, [hasPilot]);
}
