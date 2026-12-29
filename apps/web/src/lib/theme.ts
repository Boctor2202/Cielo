export type ThemePref = "light" | "dark" | "system";

/** The site is dark unless the visitor chose otherwise; "system" follows the device, only when chosen. */
const DEFAULT_THEME: ThemePref = "dark";
/** The browser bar, as --bg in globals.css. */
const BAR = { dark: "#0a1626", light: "#ffffff" };

/**
 * Inline script run before paint, so the page never flashes the wrong theme or, on the app pages, the wrong colours
 * (the look kept by look.ts, written as the same style sheet before React starts).
 */
export const themeScript = `(function(){try{var p=localStorage.getItem('cielo-theme')||'dark';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);var h=document.documentElement;h.dataset.theme=d?'dark':'light';if(!d)addEventListener('DOMContentLoaded',function(){var m=document.querySelector('meta[name=theme-color]');if(m)m.content='#ffffff';});if(/^\\/[a-z]{2}\\/app(\\/|$)/.test(location.pathname)){var c=localStorage.getItem('cielo-look-css');if(c){var s=document.createElement('style');s.id='cielo-look';s.textContent=c;document.head.appendChild(s);h.dataset.look='1';}}}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export function applyTheme(pref: ThemePref) {
  try {
    localStorage.setItem("cielo-theme", pref);
  } catch {}
  const dark = pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? BAR.dark : BAR.light);
  // the theme button follows a change made elsewhere (Roger)
  window.dispatchEvent(new Event("cielo-theme"));
}

/** The theme the pilot chose on this browser (dark when never chosen). */
export function themePref(): ThemePref {
  try {
    const p = localStorage.getItem("cielo-theme");
    return p === "dark" || p === "light" || p === "system" ? p : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function currentTheme(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
