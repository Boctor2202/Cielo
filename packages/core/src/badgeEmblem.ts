import { DISCOVERY_SERIES, type DiscoveryId, type DiscoverySeries, type Tier } from "./achievements";
import { FIGURES } from "./badgeData";
import { f1, P, SCENES, svgDefs } from "./badgeScenes";

/**
 * The discovery badges, drawn once for the website, the app and the share images: a medal in the metal of its rank
 * (one outline per series), a scene of its own in the enamel, its figure on a plaque and one star per rank.
 */

/** The metals, light and dark ends: for the texts, glows and bars beside a badge. */
export const TIER_COLORS: Record<Tier, [string, string]> = {
  bronze: ["#F0B37E", "#8A4B1F"],
  silver: ["#F1F5F9", "#7B8794"],
  gold: ["#FDE68A", "#B7791F"],
  platinum: ["#CFFAFE", "#3B82B8"],
  diamond: ["#E9D5FF", "#7C3AED"],
  legend: ["#FDA4AF", "#9F1239"],
};

/** The metals of the medals: highlight, light, body, shade, deep. */
type Metal = [string, string, string, string, string];
const METAL: Record<Tier, Metal> = {
  bronze: ["#FFE3C8", "#E8A877", "#B8703D", "#7A4322", "#4A2611"],
  silver: ["#FFFFFF", "#DDE4EC", "#A3AFBD", "#65717F", "#39434F"],
  gold: ["#FFF8D8", "#F6D77A", "#D2A036", "#8E6318", "#543808"],
  platinum: ["#FFFFFF", "#DDF3F7", "#9CC5D3", "#55849A", "#274B5E"],
  diamond: ["#FFFFFF", "#E6DCFF", "#B49BF0", "#7352C4", "#3D2482"],
  // ruby and gold
  legend: ["#FFE7AE", "#FF8A8F", "#C0142F", "#560818", "#23030A"],
};
/** A badge still to earn: dark steel. */
const STEEL: Metal = ["#8592A6", "#5E6B7E", "#3F4A5B", "#2A3342", "#151B25"];
export const metalOf = (tier: Tier, locked?: boolean) => (locked ? STEEL : METAL[tier]);

const ring = (n: number, r: (i: number) => number, turn = 0) =>
  `M${Array.from({ length: n }, (_, i) => {
    const a = ((i / n) * 2 + turn) * Math.PI - Math.PI / 2;
    return `${(32 + Math.cos(a) * r(i)).toFixed(2)} ${(34 + Math.sin(a) * r(i)).toFixed(2)}`;
  }).join("L")}Z`;

/** One outline per series, in a 64 × 68 box centred on 32 34 (absolute M, L, H, V, C, A and Z only: see `sized`). */
const FRAME: Record<DiscoverySeries, string> = {
  // a heraldic shield
  night: "M32 3L58 11V33C58 50 46 61 32 66C18 61 6 50 6 33V11Z",
  // a round medal
  nightLandings: "M32 4C48.57 4 62 17.43 62 34C62 50.57 48.57 64 32 64C15.43 64 2 50.57 2 34C2 17.43 15.43 4 32 4Z",
  // the hexagon
  landings: "M32 2L59 17.5V50.5L32 66L5 50.5V17.5Z",
  // an octagon, like a sign at the gate
  airports: ring(8, () => 31, 1 / 8),
  // twelve sides, like a coin
  countries: ring(12, () => 31, 1 / 12),
  // a sun
  distance: ring(72, (i) => (i % 2 ? 29.4 : 31.3)),
  // a pennant
  longest: "M10 3H54A6 6 0 0 1 60 9V50L32 66L4 50V9A6 6 0 0 1 10 3Z",
  // a rounded square
  types: "M32 3C55 3 61 9 61 34C61 59 55 65 32 65C9 65 3 59 3 34C3 9 9 3 32 3Z",
  // a wax seal
  signed: ring(96, (i) => 30 + Math.cos((i / 6) * 2 * Math.PI) * 1.1),
};

/** The outline on the 200 × 212 canvas, k times its full size around the centre. The coordinates are written out, not
 * left to a transform, because clip paths with a transform are not drawn the same everywhere. */
const sized = (d: string, k: number, dy = 0) => {
  const s = 3.1 * k;
  const x = (v: number) => (100 + (v - 32) * s).toFixed(1);
  const y = (v: number) => (105.4 + dy + (v - 34) * s).toFixed(1);
  return d.replace(/([MLHVCAZ])([^MLHVCAZ]*)/g, (_, c: string, rest: string) => {
    const n = rest.trim() ? rest.trim().split(/[ ,]+/).map(Number) : [];
    if (c === "H") return `H${x(n[0]!)}`;
    if (c === "V") return `V${y(n[0]!)}`;
    if (c === "A") return `A${(n[0]! * s).toFixed(1)} ${(n[1]! * s).toFixed(1)} 0 ${n[3]} ${n[4]} ${x(n[5]!)} ${y(n[6]!)}`;
    return c + n.map((v, i) => (i % 2 ? y(v) : x(v))).join(" ");
  });
};

/** The part of the canvas a badge shows (sides 64 × 68). */
const BADGE_BOX = "-6 -5.5 212 225.25";
/** The outline of a series' medal, and the box it is drawn in: what the light runs over when a badge is unlocked. */
export const badgeOutline = (series: DiscoverySeries) => ({ viewBox: BADGE_BOX, d: sized(FRAME[series], 1) });

/** A figure as an outline, centred on x, its foot on y. */
export function figure(text: string, x: number, y: number, size: number): string {
  const k = size / 100;
  const width = [...text].reduce((w, c) => w + (FIGURES[c]?.[0] ?? 24), 0) * k;
  let at = x - width / 2;
  return [...text]
    .map((c) => {
      const g = FIGURES[c];
      const from = at;
      at += (g?.[0] ?? 24) * k;
      // each pair of the outline moved into place (its commands are M, L, H, V, Q and Z)
      return g
        ? g[1].replace(/([MLHVQCZ])([^MLHVQCZ]*)/g, (_, cmd: string, rest: string) => {
            const n = rest.trim() ? rest.trim().split(/[ ,]+/).map(Number) : [];
            return cmd + n.map((v, i) => ((cmd === "H" || (cmd !== "V" && i % 2 === 0)) ? from + v * k : y + v * k).toFixed(2)).join(" ");
          })
        : "";
    })
    .join("");
}

export const starPath = (cx: number, cy: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * 2 * Math.PI - Math.PI / 2;
    const e = i % 2 ? r * 0.46 : r;
    return `${f1(cx + Math.cos(a) * e)} ${f1(cy + Math.sin(a) * e)}`;
  }).join("L")}Z`;

/** The stars above a medal: one per rank in a series (none for a single badge). */
export const starsOf = (rank: number, of: number) => (of > 1 ? rank : 0);

const EARTH_LAP = 21_639;
/** What the plaque says: the step's target, in laps of the Earth for the distances; nothing for a first time. */
export function plaqueOf(series: DiscoverySeries, id: DiscoveryId): string | undefined {
  const target: number | undefined = DISCOVERY_SERIES.find((s) => s.series === series)?.steps.find((s) => s.id === id)?.target;
  if (!target || target === 1) return undefined;
  if (series === "distance" && target % EARTH_LAP === 0) return `× ${target / EARTH_LAP}`;
  return String(target).replace(/\B(?=(\d{3})+$)/g, " ");
}

/**
 * A discovery badge as an SVG document (sides 64 × 68).
 * @param key makes the gradient ids unique when several badges share one document
 */
export function badgeEmblemSvg(o: { series: DiscoverySeries; id: DiscoveryId; tier: Tier; rank: number; of: number; locked?: boolean; size?: number; key?: string }): string {
  const g = svgDefs(o.key ?? `${o.id}${o.locked ? "l" : ""}`);
  const M = metalOf(o.tier, o.locked);
  const size = o.size ?? 640;
  const d = FRAME[o.series];
  const shape = (k: number, fill: string, extra = "", dy = 0) => `<path d="${sized(d, k, dy)}" fill="${fill}" stroke-linejoin="round" ${extra}/>`;
  const body = g.lin([[0, M[0]], [0.14, M[1]], [0.3, M[3]], [0.42, M[1]], [0.5, M[0]], [0.6, M[2]], [0.78, M[4]], [0.9, M[2]], [1, M[1]]], 0.08, 0, 0.92, 1);
  const bevel = g.lin([[0, M[4]], [0.35, M[3]], [0.62, M[1]], [1, M[0]]], 0.1, 0, 0.9, 1);
  const outer = g.clip(`<path d="${sized(d, 1)}"/>`);
  const inner = g.clip(`<path d="${sized(d, 0.8)}"/>`);

  // the cut of the metal: finer and brighter from platinum up
  const fine = o.tier === "platinum" || o.tier === "diamond" || o.tier === "legend";
  const cuts = fine ? 40 : 24;
  let facets = "";
  for (let i = 0; i < cuts; i++) {
    const a = (i / cuts) * 2 * Math.PI;
    const b = ((i + 0.5) / cuts) * 2 * Math.PI;
    facets += `M100 105L${f1(100 + Math.cos(a) * 130)} ${f1(105 + Math.sin(a) * 130)}L${f1(100 + Math.cos(b) * 130)} ${f1(105 + Math.sin(b) * 130)}Z`;
  }

  // the rim: a shadow, the metal, its cut, the groove and the inner rim
  let s =
    shape(1, "#000", 'opacity=".35"', 3.6) +
    shape(1, body) +
    `<g clip-path="${outer}">${P(facets, "#fff", `opacity="${o.locked ? 0.03 : fine ? 0.2 : 0.07}"`)}</g>` +
    shape(1, "none", `stroke="${M[0]}" stroke-width="1.1" opacity=".9"`) +
    shape(0.9, bevel) +
    shape(0.87, M[4]) +
    shape(0.855, body) +
    shape(0.82, M[4]);

  // the enamel: the scene, or its ghost while still to earn
  const scene = SCENES[o.series](g, o.rank - 1);
  s += `<g clip-path="${inner}">${
    o.locked
      ? `<rect x="0" y="0" width="200" height="212" fill="${g.lin([[0, "#1B2431"], [1, "#0E141D"]])}"/><g opacity=".5">${scene}</g><rect x="0" y="0" width="200" height="212" fill="#121A25" opacity=".4"/>`
      : scene
  }</g>`;
  // the glass over it: darker at the edge, a light from the upper left
  s +=
    shape(0.8, g.rad([[0.62, "#000", 0], [1, "#000", 0.36]])) +
    `<g clip-path="${inner}">${P("M-10 -10H210V58Q120 62 62 104T-10 190Z", g.lin([[0, "#fff", o.locked ? 0.05 : 0.15], [1, "#fff", 0.02]], 0, 0, 0.7, 1))}</g>` +
    shape(0.8, "none", `stroke="${M[4]}" stroke-width="1.5"`);

  const label = plaqueOf(o.series, o.id);
  if (label) {
    const w = Math.max(44, label.length * 11.5 + 24);
    const y = 172;
    const end = (m: 1 | -1) => {
      const x = (v: number) => f1(100 + m * (w / 2 + v));
      return `M${x(9)} ${y + 5}L${x(-6)} ${y + 3}V${y + 23}L${x(9)} ${y + 21}L${x(4)} ${y + 13}Z`;
    };
    s +=
      P(end(-1) + end(1), M[3], `stroke="${M[4]}" stroke-width=".8"`) +
      `<rect x="${f1(100 - w / 2)}" y="${y}" width="${f1(w)}" height="24" rx="5" fill="${body}" stroke="${M[4]}" stroke-width="1"/>` +
      `<rect x="${f1(100 - w / 2 + 2.2)}" y="${y + 2.2}" width="${f1(w - 4.4)}" height="19.6" rx="3.4" fill="${g.lin([[0, M[4]], [1, M[3]]])}"/>` +
      P(figure(label, 100, y + 17.8, 16.5), M[0]);
  }

  const n = o.locked ? 0 : starsOf(o.rank, o.of);
  for (let i = 0; i < n; i++) {
    const off = i - (n - 1) / 2;
    s += P(starPath(100 + off * 20, 14 + off * off * 0.9, 9.4), g.lin([[0, M[0]], [0.5, M[1]], [1, M[2]]]), `stroke="${M[4]}" stroke-width="1.6" stroke-linejoin="round"`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BADGE_BOX}" width="${size}" height="${(size * 68) / 64}">${g.defs()}${s}</svg>`;
}
