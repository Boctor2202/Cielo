/**
 * The app's look, the same on the iPhone and the website and kept on the pilot's account: light, dark or like the
 * device; an accent colour (two shades: a bright one for dark backgrounds, a deeper one that reads on light ones);
 * and a background for each mode. Alert colours (red, amber, green) never change.
 */
export type ThemeChoice = "dark" | "light" | "system";

export const ACCENT_COLORS = {
  emerald: { dark: "#22C55E", light: "#15803D" },
  azure: { dark: "#38BDF8", light: "#0369A1" },
  violet: { dark: "#A78BFA", light: "#6D28D9" },
  gold: { dark: "#E9C25A", light: "#8A5306" },
  coral: { dark: "#FB7185", light: "#BE123C" },
  lagoon: { dark: "#2DD4BF", light: "#0F766E" },
  amber: { dark: "#FB923C", light: "#C2410C" },
  platinum: { dark: "#CBD5E1", light: "#475569" },
  ruby: { dark: "#FB6F86", light: "#9F1239" },
  indigo: { dark: "#818CF8", light: "#4338CA" },
  cobalt: { dark: "#60A5FA", light: "#1D4ED8" },
  mint: { dark: "#6EE7B7", light: "#047857" },
  lime: { dark: "#A3E635", light: "#3F6A0B" },
  rose: { dark: "#F472B6", light: "#BE185D" },
  copper: { dark: "#E0A47A", light: "#9A3412" },
  sand: { dark: "#D8C9A3", light: "#78603A" },
} as const;
export type AccentColor = keyof typeof ACCENT_COLORS;
export const ACCENT_IDS = Object.keys(ACCENT_COLORS) as AccentColor[];

/** A background: the page, the panels on it, the panels inside those, the lines, the secondary text. */
export interface Ground {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  muted: string;
}

export const DARK_GROUNDS = {
  midnight: { bg: "#0A1626", surface: "#11223A", surface2: "#1C3352", border: "#1C3352", muted: "#93A6BC" },
  black: { bg: "#050507", surface: "#141419", surface2: "#1F1F26", border: "#26262F", muted: "#9BA1AC" },
  slate: { bg: "#12161C", surface: "#1B2129", surface2: "#262E38", border: "#2B343F", muted: "#9AA6B4" },
  navy: { bg: "#081230", surface: "#101E45", surface2: "#1A2B5A", border: "#1E3163", muted: "#9AA9CC" },
  forest: { bg: "#0B1A14", surface: "#13281F", surface2: "#1C382C", border: "#21402F", muted: "#9DB5A8" },
  ocean: { bg: "#061E26", surface: "#0C2D38", surface2: "#143D4B", border: "#174655", muted: "#95B3BD" },
  plum: { bg: "#160F1F", surface: "#22172F", surface2: "#302141", border: "#372647", muted: "#AFA0C0" },
  mocha: { bg: "#1A1410", surface: "#271E18", surface2: "#352A22", border: "#3C3027", muted: "#B5A797" },
} as const satisfies Record<string, Ground>;
export type DarkGround = keyof typeof DARK_GROUNDS;
export const DARK_GROUND_IDS = Object.keys(DARK_GROUNDS) as DarkGround[];

export const LIGHT_GROUNDS = {
  pearl: { bg: "#FFFFFF", surface: "#F3F6F9", surface2: "#E8EDF2", border: "#DCE3EB", muted: "#4A5D73" },
  paper: { bg: "#FAF7F0", surface: "#F9F6F0", surface2: "#E8E1D2", border: "#DDD4C2", muted: "#5C5446" },
  mist: { bg: "#F1F4F8", surface: "#F6F8FB", surface2: "#DAE1EA", border: "#CDD6E1", muted: "#4A586B" },
  mint: { bg: "#F1FAF5", surface: "#F6FCF8", surface2: "#D3EADD", border: "#C2DFCF", muted: "#43594D" },
  sky: { bg: "#F0F6FF", surface: "#F6FAFF", surface2: "#D0E0F6", border: "#BFD3EF", muted: "#465872" },
  blush: { bg: "#FFF6F6", surface: "#FFFAFA", surface2: "#F0DADC", border: "#E6C9CC", muted: "#644B4E" },
} as const satisfies Record<string, Ground>;
export type LightGround = keyof typeof LIGHT_GROUNDS;
export const LIGHT_GROUND_IDS = Object.keys(LIGHT_GROUNDS) as LightGround[];

/** The pilot's look as kept on the account (each part optional: the default stands in). */
export interface Look {
  theme?: ThemeChoice;
  accent?: AccentColor;
  dark?: DarkGround;
  light?: LightGround;
}
export const DEFAULT_LOOK: Required<Look> = { theme: "dark", accent: "emerald", dark: "midnight", light: "pearl" };

/** A look as read from storage or the account: only values the app knows; anything else is dropped. */
export function cleanLook(raw: unknown): Look {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as Record<string, unknown>;
  const out: Look = {};
  if (r.theme === "dark" || r.theme === "light" || r.theme === "system") out.theme = r.theme;
  if (typeof r.accent === "string" && r.accent in ACCENT_COLORS) out.accent = r.accent as AccentColor;
  if (typeof r.dark === "string" && r.dark in DARK_GROUNDS) out.dark = r.dark as DarkGround;
  if (typeof r.light === "string" && r.light in LIGHT_GROUNDS) out.light = r.light as LightGround;
  return out;
}

export const sameLook = (a: Look, b: Look) => a.theme === b.theme && a.accent === b.accent && a.dark === b.dark && a.light === b.light;

/** The relative luminance of a colour ("#1A1410"), 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h.slice(0, 6), 16);
  const ch = (v: number) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

/** The text that reads on a background: light on a deep one, dark on a pale one (whatever the theme says). */
export const textOn = (bg: string) => (contrast("#E8EEF5", bg) >= contrast("#0A1626", bg) ? "#E8EEF5" : "#0A1626");

/** The colours of a look in a mode: its background, the text that reads on it, and its accent with its own text. */
export function lookColors(look: Look, mode: "dark" | "light") {
  const l = { ...DEFAULT_LOOK, ...cleanLook(look) };
  const ground: Ground = mode === "dark" ? DARK_GROUNDS[l.dark] : LIGHT_GROUNDS[l.light];
  const accent = ACCENT_COLORS[l.accent][mode];
  const text = textOn(ground.bg);
  // the secondary text too follows the background (kept when it already reads well on the panels)
  const muted = contrast(ground.muted, ground.surface) >= 4.5 ? ground.muted : text === "#0A1626" ? "#4A5D73" : "#A9B6C6";
  // the text on the accent: the deep background (or ink) on a bright accent, white on a deep one
  const ink = luminance(ground.bg) < 0.2 ? ground.bg : "#0A1626";
  const onAccent = contrast(ink, accent) >= contrast("#FFFFFF", accent) ? ink : "#FFFFFF";
  return { ...ground, muted, text, accent, onAccent };
}
