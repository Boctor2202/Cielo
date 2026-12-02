export type ThemePref = "light" | "dark" | "system";

/** Inline script run before paint, so the page never flashes the wrong theme. */
export const themeScript = `(function(){try{var p=localStorage.getItem('cielo-theme')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';}catch(e){document.documentElement.dataset.theme='light';}})();`;

export function applyTheme(pref: ThemePref) {
  try {
    localStorage.setItem("cielo-theme", pref);
  } catch {}
  const dark = pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  // the theme button follows a change made elsewhere (Roger)
  window.dispatchEvent(new Event("cielo-theme"));
}

/** The theme the pilot chose on this browser (system when never chosen). */
export function themePref(): ThemePref {
  try {
    const p = localStorage.getItem("cielo-theme");
    return p === "dark" || p === "light" ? p : "system";
  } catch {
    return "system";
  }
}

export function currentTheme(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
