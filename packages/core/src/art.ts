import { HOUR_LEVELS, type Tier } from "./achievements";
import { LAND } from "./badgeData";
import { figure, metalOf, starPath } from "./badgeEmblem";
import { C, f1, G, L, laurel, P, svgDefs } from "./badgeScenes";

/** How each hour level is dressed, in the order of HOUR_LEVELS: the more hours, the more feathers. */
const FEATHERS = [4, 5, 5, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9];
const STARS = [0, 1, 1, 2, 1, 2, 3, 1, 2, 1, 2, 0, 0];

/**
 * Pilot wings for the hour levels, as an SVG document (sides 120 × 56) shared by the website, the app and the share
 * images: a globe in a ring of the level's metal with its figure, feathers on each side, then stars, a laurel from
 * 4,000 h and a crown from 15,000 h.
 */
export function wingsSvg(opts: { hours: number; tier: Tier; locked?: boolean; id?: string }): string {
  const { hours, tier, locked } = opts;
  const i = Math.max(0, HOUR_LEVELS.findIndex((l) => l.hours === hours));
  const g = svgDefs(opts.id ?? `w${hours}${locked ? "l" : ""}`);
  const M = metalOf(tier, locked);
  const ruby = tier === "legend" && !locked;
  const metal = g.lin([[0, M[0]], [0.35, M[1]], [0.7, M[2]], [1, M[3]]]);
  const n = FEATHERS[i]!;
  let s = "";
  // two layers of feathers, the back one shorter; the longest at the top
  for (const back of [true, false])
    for (let k = n - 1; k >= 0; k--) {
      if (back && k > n - 3) continue;
      const y = 52 + k * 6.4 - (back ? 5 : 0);
      const len = (118 - k * 9.5) * (back ? 0.72 : 1) * (0.8 + 0.2 * Math.min(1, i / 8));
      const ty = y - 22 + k * 3.6;
      for (const m of [-1, 1]) {
        const x = (v: number) => f1(150 + m * (14 + v));
        s +=
          P(`M${x(0)} ${f1(y - 4.3)}C${x(len * 0.35)} ${f1(y - 8.3)} ${x(len * 0.75)} ${f1(ty - 3)} ${x(len)} ${f1(ty)}C${x(len * 0.8)} ${f1(ty + 9)} ${x(len * 0.4)} ${f1(y + 6.3)} ${x(0)} ${f1(y + 4.3)}Z`, metal, `stroke="${M[4]}" stroke-width=".9" stroke-linejoin="round"`) +
          L(`M${x(6)} ${f1(y)}C${x(len * 0.4)} ${f1(y - 2)} ${x(len * 0.7)} ${f1(ty + 2)} ${x(len * 0.9)} ${f1(ty + 1.5)}`, M[4], 0.7, 'opacity=".45"');
      }
    }
  if (hours >= 4000) s += laurel(150, 80, 47, g.lin([[0, M[0]], [1, M[2]]]), 8);
  // the medallion
  const rim = g.lin([[0, M[0]], [0.2, M[1]], [0.4, M[3]], [0.55, M[0]], [0.75, M[3]], [1, M[1]]], 0, 0, 1, 1);
  const sea = locked ? ["#2A3444", "#10151E"] : ruby ? ["#8C2438", "#2A0610"] : ["#2E5FA8", "#071733"];
  const disc = g.clip('<circle cx="150" cy="80" r="30"/>');
  const label = hoursLabel(hours);
  const size = label.length > 3 ? 18.5 : label.length > 2 ? 21 : 24;
  const text = figure(label, 150, 80 + size * 0.36, size);
  s +=
    C(150, 82, 36, "#000", 'opacity=".3"') +
    C(150, 80, 36, rim) +
    C(150, 80, 31.5, M[4]) +
    C(150, 80, 30, g.rad([[0, sea[0]!], [1, sea[1]!]], 0.4, 0.3, 0.8)) +
    `<g clip-path="${disc}">${G("translate(150 80) scale(.3)", P(LAND.atlantic, M[1]), `opacity="${locked ? 0.25 : 0.5}"`)}${P("M110 40H190V66Q150 70 128 92T110 110Z", "#fff", `opacity="${locked ? 0.04 : 0.14}"`)}</g>` +
    P(text, "none", `stroke="${locked ? "#10151E" : ruby ? "#2A0610" : "#06122A"}" stroke-width="4" stroke-linejoin="round"`) +
    P(text, locked ? "#8A97AB" : "#fff");
  if (!locked) {
    const stars = STARS[i]!;
    for (let k = 0; k < stars; k++) {
      const off = k - (stars - 1) / 2;
      s += P(starPath(150 + off * 19, stars === 3 && off === 0 ? 29 : 32, 9), metal, `stroke="${M[4]}" stroke-width="1" stroke-linejoin="round"`);
    }
  }
  if (hours >= 15_000) {
    const gem = locked ? M[1] : hours >= 20_000 ? "#FF5A6E" : "#FFF3C4";
    s += P("M128 22L136 36L143 17L150 34L157 17L164 36L172 22L168 45H132Z", metal, `stroke="${M[4]}" stroke-width="1.1" stroke-linejoin="round"`);
    for (const [x, y] of [[128, 20], [143, 15], [157, 15], [172, 20]] as const) s += C(x, y, 2.8, gem, `stroke="${M[4]}" stroke-width=".7"`);
    s += C(150, 40, 2.6, gem);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 2.5 280 130.67" width="600" height="280">${g.defs()}${s}</svg>`;
}

/** The figure printed on a level's wings: 500, 1k, 1.5k… */
export const hoursLabel = (hours: number) => (hours >= 1000 ? `${hours / 1000}k` : String(hours));
