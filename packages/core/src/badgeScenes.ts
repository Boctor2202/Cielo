import type { DiscoverySeries } from "./achievements";
import { LAND } from "./badgeData";

/**
 * The scene in the enamel of each discovery badge, on a 200 × 212 canvas: one per step, richer at every rank.
 * Plain SVG only (gradients, clip paths, transforms; no filter, no nested <svg>, no font), so that the same drawing
 * works on the website, in the app (react-native-svg) and in the share images.
 */

export type Stop = [offset: number, colour: string, opacity?: number];
/** Collects the gradients and clip paths of one document, with ids that start with its key. */
export function svgDefs(key: string) {
  const k = key.replace(/[^a-zA-Z0-9_-]/g, "");
  let d = "";
  let n = 0;
  const st = (s: Stop[]) => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? "" : ` stop-opacity="${a}"`}/>`).join("");
  // the same gradient is written once, however many lights use it
  const known = new Map<string, string>();
  const add = (make: (id: string) => string) => {
    const same = make("");
    const before = known.get(same);
    if (before) return before;
    const id = `${k}_${n++}`;
    d += make(id);
    known.set(same, `url(#${id})`);
    return `url(#${id})`;
  };
  return {
    lin: (s: Stop[], x1 = 0, y1 = 0, x2 = 0, y2 = 1) => add((i) => `<linearGradient id="${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${st(s)}</linearGradient>`),
    rad: (s: Stop[], cx = 0.5, cy = 0.5, r = 0.5) => add((i) => `<radialGradient id="${i}" cx="${cx}" cy="${cy}" r="${r}">${st(s)}</radialGradient>`),
    clip: (p: string) => add((i) => `<clipPath id="${i}">${p}</clipPath>`),
    defs: () => `<defs>${d}</defs>`,
  };
}
type Ctx = ReturnType<typeof svgDefs>;
type Plan = "glider" | "piston" | "turboprop" | "jet" | "airliner" | "heavy";

const pi = Math.PI;
export const f1 = (x: number) => +x.toFixed(1);
export const P = (d: string, fill: string, x = "") => `<path d="${d}" fill="${fill}" ${x}/>`,
  C = (x: number, y: number, r: number, fill: string, e = "") => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fill}" ${e}/>`,
  L = (d: string, c: string, w: number, e = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${e}/>`,
  G = (t: string, s: string, e = "") => `<g transform="${t}" ${e}>${s}</g>`,
  BG = (f: string) => `<rect x="0" y="0" width="200" height="212" fill="${f}"/>`;
const rnd = (s: number) => () => {
  s = (s * 16807) % 2147483647;
  return s / 2147483647;
};
const starry = (n: number, seed: number, y1 = 110, o = 0.9) => {
  const r = rnd(seed);
  let s = "";
  for (let i = 0; i < n; i++) s += C(20 + r() * 160, 18 + r() * (y1 - 18), 0.5 + r() ** 3 * 1.5, "#fff", `opacity="${f1(0.25 + r() * o * 0.7)}"`);
  return s;
};
const spark = (x: number, y: number, r: number, c = "#fff", o = 1) =>
  P(
    `M${x} ${y - r}Q${x + r * 0.12} ${y - r * 0.12} ${x + r} ${y}Q${x + r * 0.12} ${y + r * 0.12} ${x} ${y + r}Q${x - r * 0.12} ${y + r * 0.12} ${x - r} ${y}Q${x - r * 0.12} ${y - r * 0.12} ${x} ${y - r}Z`,
    c,
    `opacity="${o}"`,
  );
// aircraft seen from above, nose up, about 20 units
const PL: Record<Plan, [number, number][]> = {
  glider: [
    [0, -6],
    [0.6, -4.6],
    [0.7, -1.6],
    [13, -0.7],
    [13, 0],
    [0.7, 0.5],
    [0.35, 6],
    [2.6, 6.3],
    [2.6, 7.2],
    [0, 7.2],
  ],
  piston: [
    [0, -7],
    [0.9, -6.2],
    [1.1, -3.4],
    [9.4, -2.9],
    [9.6, -0.5],
    [1, 0],
    [0.5, 5.2],
    [3.3, 5.6],
    [3.3, 7.2],
    [0, 7.4],
  ],
  turboprop: [
    [0, -9],
    [0.9, -7.6],
    [1.1, -3],
    [2.5, -2.7],
    [2.6, -5],
    [3.7, -5],
    [3.8, -2.5],
    [10.6, -1.4],
    [10.6, -0.1],
    [1.1, 0.7],
    [0.6, 6.6],
    [4, 7.3],
    [4, 8.5],
    [0, 8.8],
  ],
  jet: [
    [0, -10],
    [0.8, -8.2],
    [1.1, -5],
    [1.1, -0.8],
    [8.8, 3.7],
    [8.8, 4.7],
    [1.1, 3.1],
    [1.2, 3.5],
    [2.5, 3.5],
    [2.5, 6.2],
    [1, 6.4],
    [0.7, 7.8],
    [3.8, 9.3],
    [3.8, 10],
    [0, 9.8],
  ],
  airliner: [
    [0, -10.6],
    [1, -9],
    [1.2, -6],
    [1.2, -3],
    [3.2, -1.7],
    [3.2, -3.3],
    [4.5, -3.3],
    [4.5, -0.9],
    [10.4, 3.4],
    [10.6, 4.8],
    [1.2, 2.3],
    [0.9, 6.9],
    [4, 9],
    [4, 10],
    [0, 9.3],
  ],
  heavy: [
    [0, -12],
    [1.2, -10.3],
    [1.4, -7],
    [1.4, -3.6],
    [3.2, -2.3],
    [3.2, -4],
    [4.6, -4],
    [4.6, -1.3],
    [6.9, 0.4],
    [6.9, -1.2],
    [8.2, -1.2],
    [8.2, 1.4],
    [12.6, 4.9],
    [12.8, 6.3],
    [1.4, 2.6],
    [1, 8],
    [4.8, 10.5],
    [4.8, 11.6],
    [0, 10.9],
  ],
};
const plane = (t: Plan, x: number, y: number, s: number, a = 0, c = "#fff", e = "") => {
  const h = PL[t],
    d =
      "M" +
      [
        ...h,
        ...h
          .slice(1, -1)
          .reverse()
          .map(([a, b]) => [-a, b]),
      ]
        .map((p) => p.map(f1).join(" "))
        .join("L") +
      "Z";
  return G(`translate(${f1(x)} ${f1(y)}) rotate(${f1(a)}) scale(${f1(s * 10) / 10})`, P(d, c, 'stroke="' + c + '" stroke-width=".5" stroke-linejoin="round"'), e);
};
const jetS = (t: Plan, x: number, y: number, s: number, a: number, c = "#fff") => plane(t, x + 1.6, y + 2.4, s, a, "#000", 'opacity=".28"') + plane(t, x, y, s, a, c);
const globe = (
  g: Ctx,
  v: keyof typeof LAND,
  x: number,
  y: number,
  r: number,
  {
    sea = ["#3E8BE0", "#0B2E66", "#050F26"],
    land = ["#F6E3A8", "#C79A3C"],
    rim = "#9CC9FF",
    grid = 0.16,
  }: { sea?: [string, string, string]; land?: [string, string]; rim?: string; grid?: number } = {},
) => {
  const cl = g.clip(`<circle cx="${x}" cy="${y}" r="${r}"/>`),
    s = r / 100;
  let m = "";
  for (const q of [0.34, 0.77]) m += `<ellipse cx="${x}" cy="${y}" rx="${f1(r * q)}" ry="${r}" fill="none" stroke="#fff" stroke-width=".7" opacity="${grid}"/>`;
  for (const q of [-0.5, 0, 0.5]) m += L(`M${f1(x - r * Math.sqrt(1 - q * q))} ${f1(y + r * q)}H${f1(x + r * Math.sqrt(1 - q * q))}`, "#fff", 0.7, `opacity="${grid}"`);
  return (
    C(
      x,
      y,
      r * 1.16,
      g.rad([
        [0.8, rim, 0.55],
        [1, rim, 0],
      ]),
    ) +
    C(
      x,
      y,
      r,
      g.rad(
        [
          [0, sea[0]],
          [0.6, sea[1]],
          [1, sea[2]],
        ],
        0.36,
        0.3,
        0.8,
      ),
    ) +
    `<g clip-path="${cl}">${G(
      `translate(${x} ${y}) scale(${s})`,
      P(
        LAND[v],
        g.lin([
          [0, land[0]],
          [1, land[1]],
        ]),
        `stroke="${land[0]}" stroke-width="${f1(0.6 / s)}" stroke-linejoin="round"`,
      ),
    )}${m}</g>` +
    C(
      x,
      y,
      r,
      g.rad(
        [
          [0, "#fff", 0.35],
          [0.45, "#fff", 0],
          [0.72, "#000", 0],
          [1, "#000", 0.55],
        ],
        0.34,
        0.26,
        0.85,
      ),
    ) +
    C(x, y, r - 0.4, "none", `stroke="${rim}" stroke-width=".9" opacity=".7"`)
  );
};
export const moon = (g: Ctx, x: number, y: number, r: number) => {
  let s = C(
    x,
    y,
    r * 1.9,
    g.rad([
      [0.4, "#FFF3CF", 0.45],
      [1, "#FFF3CF", 0],
    ]),
  );
  s += C(
    x,
    y,
    r,
    g.rad(
      [
        [0, "#FFFEF6"],
        [0.55, "#E9E2CC"],
        [1, "#9D957F"],
      ],
      0.36,
      0.32,
      0.8,
    ),
  );
  for (const [a, b, q] of [
    [-0.3, -0.35, 0.2],
    [0.25, -0.12, 0.26],
    [-0.12, 0.3, 0.3],
    [0.45, 0.4, 0.14],
    [-0.58, 0.1, 0.13],
    [0.1, -0.62, 0.1],
    [0.58, -0.4, 0.1],
  ] as const)
    s += C(x + a * r, y + b * r, q * r, "#A79F88", 'opacity=".42"') + C(x + a * r + q * r * 0.12, y + b * r + q * r * 0.14, q * r * 0.86, "#D9D1BA", 'opacity=".55"');
  return s;
};
export const laurel = (x: number, y: number, r: number, c: string, n = 8, sp = 1.15) => {
  let s = "";
  for (const m of [-1, 1]) {
    s += L(`M${x} ${y + r}A${r} ${r} 0 0 ${m < 0 ? 1 : 0} ${f1(x + m * r * Math.sin(sp * 1.9))} ${f1(y + r * Math.cos(sp * 1.9))}`, c, 1.4);
    for (let i = 0; i < n; i++) {
      const a = 0.22 + (i / n) * sp * 1.75,
        px = x + m * Math.sin(a) * r,
        py = y + Math.cos(a) * r,
        d = ((-a * 180) / pi) * m;
      for (const o of [-1, 1])
        s += G(
          `translate(${f1(px)} ${f1(py)}) rotate(${f1(d + o * 38 * m + (m < 0 ? 180 : 0))})`,
          P(`M0 0C${r * 0.07} ${-r * 0.08} ${r * 0.18} ${-r * 0.08} ${r * 0.24} 0C${r * 0.18} ${r * 0.05} ${r * 0.07} ${r * 0.05} 0 0Z`, c),
        );
    }
  }
  return s;
};
// front view, wheels down
const FRONT: Record<"light" | "turboprop" | "jet" | "airliner" | "heavy", { r: number; w: number; e: number[]; g: number; hi?: 1; p?: 1; rear?: 1 }> = {
  light: { r: 2.6, w: 19, e: [], g: 5, hi: 1 },
  turboprop: { r: 3.1, w: 21, e: [7], p: 1, g: 6 },
  jet: { r: 3.3, w: 20, e: [], rear: 1, g: 5.5 },
  airliner: { r: 4.2, w: 26, e: [8.5], g: 7.5 },
  heavy: { r: 5.2, w: 34, e: [9.5, 18], g: 9 },
};
const front = (t: keyof typeof FRONT, x: number, y: number, s: number) => {
  const d = "#10192A",
    b = "#F4F7FB",
    q = "#AAB7C8";
  const T = FRONT[t];
  let o = "";
  const wy = T.hi ? -2.4 : 1.4,
    tip = wy - T.w * 0.13;
  o += P(`M-.5 ${-T.r * 2.7}L.5 ${-T.r * 2.7}L.8 0L-.8 0Z`, q);
  o += P(
    t === "light" || t === "airliner" || t === "heavy"
      ? `M-${T.w * 0.3} ${-T.r * 0.9}L0 ${-T.r * 0.5}L${T.w * 0.3} ${-T.r * 0.9}L0 ${-T.r * 0.15}Z`
      : `M-${T.w * 0.26} ${-T.r * 2.75}H${T.w * 0.26}V${-T.r * 2.5}H-${T.w * 0.26}Z`,
    q,
  );
  o += P(`M-${T.w} ${f1(tip)}L0 ${wy - 0.9}L${T.w} ${f1(tip)}L${T.w} ${f1(tip + 0.5)}L0 ${wy + 1.5}L-${T.w} ${f1(tip + 0.5)}Z`, "#DCE4EE");
  for (const m of [-1, 1]) {
    for (const e of T.e) {
      const ey = wy - e * 0.13 + (T.p ? -0.2 : 2.4),
        er = t === "heavy" ? 2.3 : T.p ? 1.5 : 2.5;
      if (T.p) o += C(m * e, ey, 4, "#fff", 'opacity=".22"');
      o += C(m * e, ey, er, q) + C(m * e, ey, er * 0.72, d) + C(m * e, ey, er * 0.24, q);
    }
    if (T.rear) o += C(m * 5, -2, 1.9, q) + C(m * 5, -2, 1.35, d);
    const gx = m * T.r * (T.hi ? 1.1 : 1.15);
    o += L(`M${f1(gx * 0.8)} 1V${T.g - 1}`, q, 0.7) + `<rect x="${f1(gx - 1.1)}" y="${T.g - 2}" width="2.2" height="3" rx=".7" fill="${d}"/>`;
    o += C(m * T.w, tip + 0.2, 0.9, m < 0 ? "#FF5A5A" : "#4ADE80");
  }
  o += L(`M0 ${T.r}V${T.g - 0.8}`, q, 0.6) + `<rect x="-.7" y="${T.g - 1.8}" width="1.4" height="2.4" rx=".5" fill="${d}"/>`;
  if (t === "light") o += C(0, 0, 5.4, "#fff", 'opacity=".2"');
  o += C(0, 0, T.r, b) + P(`M-${T.r * 0.7} ${-T.r * 0.15}Q0 ${-T.r * 0.95} ${T.r * 0.7} ${-T.r * 0.15}Q0 ${-T.r * 0.42} -${T.r * 0.7} ${-T.r * 0.15}Z`, d);
  return G(`translate(${x} ${y}) scale(${s})`, o);
};
const rays = (x: number, y: number, n: number, r: number, c: string, o: number) => {
  let s = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * pi,
      w = (pi / n) * 0.5;
    s += `M${x} ${y}L${f1(x + Math.cos(a - w) * r)} ${f1(y + Math.sin(a - w) * r)}L${f1(x + Math.cos(a + w) * r)} ${f1(y + Math.sin(a + w) * r)}Z`;
  }
  return P(s, c, `opacity="${o}"`);
};
export const SCENES: Record<DiscoverySeries, (g: Ctx, i: number) => string> = {
  night(g) {
    return (
      BG(
        g.lin([
          [0, "#050A1F"],
          [0.55, "#14275C"],
          [1, "#3A4E93"],
        ]),
      ) +
      starry(34, 7, 150) +
      moon(g, 100, 88, 46) +
      jetS("jet", 103, 86, 3, 58, "#0B1430") +
      L("M30 133Q62 114 86 97", "#fff", 1.6, 'opacity=".35"') +
      P("M10 168Q50 146 92 160T200 150V212H0Z", "#0A1538") +
      P("M0 182Q60 160 120 174T200 168V212H0Z", "#060D26") +
      spark(52, 48, 7) +
      spark(150, 140, 5, "#fff", 0.8)
    );
  },
  nightLandings(g, i) {
    const sky = [
      ["#101C4A", "#E0785A"],
      ["#0B1540", "#3C62B8"],
      ["#170F45", "#8A4FB8"],
      ["#0A1038", "#4A56B8"],
      ["#04122A", "#12705F"],
    ][i]!;
    let s =
      BG(
        g.lin([
          [0, sky[0]!],
          [1, sky[1]!],
        ]),
      ) + starry(16 + i * 7, 31 + i, 90);
    if (i === 4)
      for (const [d, c, o] of [
        ["M20 78Q60 30 104 60T190 34L190 62Q150 92 104 78T20 104Z", "#34D399", 0.45],
        ["M20 62Q70 20 120 44T190 20L190 36Q140 66 104 54T20 82Z", "#67E8F9", 0.3],
      ] as const)
        s += P(
          d,
          g.lin([
            [0, c, 0],
            [0.6, c, 1],
            [1, c, 0],
          ]),
          `opacity="${o}"`,
        );
    if (i === 1) s += moon(g, 100, 80, 30);
    if (i === 3) {
      s += P(
        "M10 70Q80 20 196 30L190 52Q100 44 20 96Z",
        g.lin(
          [
            [0, "#C7B8FF", 0],
            [0.5, "#E8DEFF", 0.42],
            [1, "#C7B8FF", 0],
          ],
          0,
          0,
          1,
          0,
        ),
      );
      for (const [x, y] of [
        [64, 62],
        [136, 76],
        [112, 50],
      ] as const)
        s += L(`M${x} ${y}l-20 -9`, "#fff", 1.3, 'opacity=".55"') + spark(x, y, 5);
    }
    if (i === 0 || i === 2) s += P("M142 38a14 14 0 1 0 12 21a11 11 0 0 1-12-21Z", "#FFF3CF");
    const hz = 104;
    if (i >= 3)
      for (let k = 0; k < 22; k++) {
        const x = 22 + k * 7.3,
          h = 4 + ((k * 37) % 11) + (k > 7 && k < 15 ? 6 : 0);
        s += `<rect x="${f1(x)}" y="${hz - h}" width="5.4" height="${h}" fill="#0B1230"/>` + C(x + 2.6, hz - h * 0.5, 0.7, "#FFD88A");
      }
    if (i >= 3)
      s += `<ellipse cx="100" cy="${hz}" rx="90" ry="20" fill="${g.rad([
        [0, "#FFB95E", 0.5],
        [1, "#FFB95E", 0],
      ])}"/>`;
    s +=
      `<rect x="0" y="${hz}" width="200" height="110" fill="${g.lin([
        [0, "#16244F"],
        [1, "#070C1E"],
      ])}"/>` +
      P(
        `M95 ${hz}H105L154 200H46Z`,
        g.lin([
          [0, "#3A4869"],
          [1, "#1B2438"],
        ]),
      );
    const X = (u: number, t: number) => 100 + u * (5 + t * 49),
      YY = (t: number) => hz + t * 96,
      T = [0.03, 0.09, 0.17, 0.28, 0.42, 0.6, 0.82];
    const lt = (x: number, y: number, t: number, c: string) =>
      C(
        x,
        y,
        4 + t * 10,
        g.rad([
          [0, c, 0.95],
          [0.35, c, 0.45],
          [1, c, 0],
        ]),
      ) + C(x, y, 1.1 + t * 2.6, "#fff");
    for (const t of T) {
      s += lt(X(-1.06, t), YY(t), t, "#FFD27A") + lt(X(1.06, t), YY(t), t, "#FFD27A");
    }
    for (const t of [0.05, 0.13, 0.23, 0.36, 0.52, 0.72])
      i >= 1
        ? (s += lt(100, YY(t), t * 0.7, "#FFFFFF"))
        : (s += P(`M${f1(100 - 0.4 - t * 1.6)} ${f1(YY(t))}h${f1(0.8 + t * 3.2)}l${f1(t)} ${f1(2 + t * 9)}h${f1(-0.8 - t * 5.2)}Z`, "#fff", 'opacity=".75"'));
    if (i >= 2) for (let k = 0; k < 4; k++) s += lt(72 - k * 8, hz + 13, 0.34, k < 2 ? "#FF3B3B" : "#FFFFFF") + C(72 - k * 8, hz + 13, 2, k < 2 ? "#FF6B6B" : "#fff");
    if (i >= 3) for (const t of [0.3, 0.45, 0.64]) for (const u of [-0.62, -0.44, 0.44, 0.62]) s += lt(X(u, t), YY(t), t * 0.5, "#fff");
    if (i >= 4) for (let k = 0; k < 9; k++) s += lt(X(-0.96 + k * 0.24, 0.93), YY(0.93), 0.55, "#4ADE80");
    return s;
  },
  landings(g, i) {
    const t = (["light", "turboprop", "jet", "airliner", "heavy"] as const)[i]!,
      sky = [
        ["#5BB6F2", "#D9F1FF"],
        ["#2F7FD0", "#BFE3F7"],
        ["#3B3C8F", "#FF9F6B"],
        ["#1E5E9E", "#DDEBF5"],
        ["#3A0F2E", "#FFB04A"],
      ][i]!;
    let s = BG(
      g.lin([
        [0, sky[0]!],
        [0.55, sky[1]!],
        [1, sky[1]!],
      ]),
    );
    const hz = 126;
    if (i === 0)
      s +=
        C(146, 58, 12, "#FFF6D0") +
        C(
          146,
          58,
          26,
          g.rad([
            [0, "#fff", 0.6],
            [1, "#fff", 0],
          ]),
        ) +
        P("M0 126Q40 100 84 118T200 104V140H0Z", "#5FA75B") +
        P("M0 130Q70 114 130 124T200 120V140H0Z", "#3E8446");
    if (i === 1)
      s +=
        `<rect x="0" y="108" width="200" height="30" fill="${g.lin([
          [0, "#1C6FA8"],
          [1, "#3FB3C8"],
        ])}"/>` +
        P("M24 108L60 92L92 108Z", "#2B5D7C") +
        P("M130 108L160 84L196 108Z", "#244E6B");
    if (i === 2)
      s +=
        C(
          100,
          112,
          58,
          g.rad([
            [0, "#FFF2C4", 0.95],
            [0.35, "#FFC069", 0.55],
            [1, "#FF8A4A", 0],
          ]),
        ) +
        C(100, 112, 22, "#FFF1C9") +
        P("M0 118H200V140H0Z", "#5B2C5A") +
        P("M0 120Q50 110 100 118T200 112V140H0Z", "#3A1D48");
    if (i === 3)
      s +=
        P(
          "M6 130L48 62L72 96L104 46L140 100L160 76L196 130Z",
          g.lin([
            [0, "#8FA9C4"],
            [1, "#3D5874"],
          ]),
        ) +
        P("M48 62L57 75L50 80L44 74L38 79ZM104 46L117 66L108 72L101 64L92 73L90 68ZM160 76L169 89L160 91L152 87Z", "#fff") +
        P("M0 128Q60 112 200 124V140H0Z", "#2F4B3E");
    if (i === 4)
      s +=
        rays(100, 112, 26, 150, "#FFD98A", 0.28) +
        C(
          100,
          112,
          66,
          g.rad([
            [0, "#FFF8DC", 1],
            [0.4, "#FFC75E", 0.6],
            [1, "#FF8A3A", 0],
          ]),
        ) +
        C(100, 112, 30, "#FFF4CF") +
        P("M0 122H200V140H0Z", "#4A1630");
    const ap = i === 0 ? ["#6DB562", "#3C7D3F"] : ["#4B5568", "#1D2430"];
    s +=
      `<rect x="0" y="${hz}" width="200" height="90" fill="${g.lin(
        i === 0
          ? [
              [0, "#4D9850"],
              [1, "#2C6434"],
            ]
          : [
              [0, i === 4 ? "#3A1226" : i === 2 ? "#2F1A3E" : "#4C6A58"],
              [1, "#12191F"],
            ],
      )}"/>` +
      P(
        `M86 ${hz}H114L176 206H24Z`,
        g.lin([
          [0, ap[0]!],
          [1, ap[1]!],
        ]),
      ) +
      P(`M98.6 130H101.4L102 138H98ZM97.6 144H102.4L103.4 156H96.6ZM96 164H104L105.6 182H94.4Z`, "#fff", 'opacity=".85"');
    if (i) s += L(`M87 ${hz}L28 206M113 ${hz}L172 206`, "#fff", 1.3, 'opacity=".7"');
    const sc = [2.5, 2.3, 2.5, 2.05, 1.72][i]!,
      y = [104, 102, 100, 98, 96][i]!;
    s += `<ellipse cx="100" cy="${y + 22}" rx="${[34, 38, 40, 44, 50][i]!}" ry="4" fill="#000" opacity=".3"/>`;
    if (i > 1)
      for (const m of [-1, 1])
        s += C(
          100 + m * 12,
          y + 19,
          10,
          g.rad([
            [0, "#fff", 0.55],
            [1, "#fff", 0],
          ]),
        );
    return s + front(t, 100, y, sc);
  },
  airports(g, i) {
    const night = i >= 3;
    let s = BG(
      g.lin(
        i === 0
          ? [
              [0, "#3FA0E8"],
              [1, "#D6F0FF"],
            ]
          : i === 1
            ? [
                [0, "#F08A5D"],
                [1, "#FFE0A8"],
              ]
            : i === 2
              ? [
                  [0, "#1F5FA8"],
                  [1, "#BFE0F2"],
                ]
              : [
                  [0, "#070D26"],
                  [1, "#2A3F82"],
                ],
      ),
    );
    const glass = (x: number, y: number, w: number, h: number) =>
      P(
        `M${x - w} ${y}L${x - w * 0.78} ${y + h}H${x + w * 0.78}L${x + w} ${y}Z`,
        g.lin([
          [0, night ? "#FFE9AE" : "#CFF3FF"],
          [1, night ? "#F2A93B" : "#3E8FBE"],
        ]),
      ) +
      L(`M${x - w * 0.33} ${y}L${x - w * 0.26} ${y + h}M${x + w * 0.33} ${y}L${x + w * 0.26} ${y + h}`, "#0D1B33", 1.4) +
      P(`M${x - w * 1.12} ${y - 5}H${x + w * 1.12}L${x + w} ${y}H${x - w}Z`, "#0F1D36") +
      P(`M${x - w * 0.86} ${y + h}H${x + w * 0.86}L${x + w * 0.5} ${y + h + 7}H${x - w * 0.5}Z`, "#0F1D36");
    const tower = (x: number, y: number, w: number, h: number, b = 180) =>
      P(
        `M${x - w * 0.34} ${y + h}H${x + w * 0.34}L${x + w * 0.46} ${b}H${x - w * 0.46}Z`,
        g.lin(
          [
            [0, "#F5F8FC"],
            [0.5, "#C7D2DF"],
            [1, "#7E8EA3"],
          ],
          0,
          0,
          1,
          0,
        ),
      ) +
      glass(x, y, w, h) +
      L(`M${x} ${y - 5}V${y - 20}`, "#0F1D36", 1.8) +
      C(x, y - 21, 2, "#FF5A5A") +
      C(
        x,
        y - 21,
        6,
        g.rad([
          [0, "#FF5A5A", 0.7],
          [1, "#FF5A5A", 0],
        ]),
      );
    if (i === 0) {
      s +=
        C(54, 54, 16, "#FFF6D0") +
        P("M0 150Q60 128 110 142T200 132V212H0Z", "#4D9E57") +
        P("M0 166Q80 148 200 160V212H0Z", "#357B43") +
        L("M78 168V52", "#E9EEF5", 4) +
        L("M79.5 168V52", "#8A98AB", 1.2);
      const a = [
          [0, 10],
          [22, 11.5],
          [44, 13],
          [64, 15],
          [82, 17],
        ],
        w = [11, 9.4, 7.8, 6.3, 5];
      for (let k = 0; k < 4; k++)
        s += P(
          `M${80 + a[k]![0]!} ${52 + a[k]![1]! - 10 - (w[k]! - 11)}L${80 + a[k + 1]![0]!} ${52 + a[k + 1]![1]! - 10 + (11 - w[k + 1]!)}V${52 + a[k + 1]![1]! - 10 + (11 - w[k + 1]!) + w[k + 1]! * 2}L${80 + a[k]![0]!} ${52 + a[k]![1]! - 10 - (w[k]! - 11) + w[k]! * 2}Z`,
          k % 2 ? "#FFFFFF" : "#F2662B",
        );
      s += P("M80 53Q120 56 162 68L162 72Q120 62 80 60Z", "#fff", 'opacity=".3"');
    }
    if (i === 1)
      s +=
        C(146, 120, 20, "#FFF4D2") +
        P("M0 142H200V212H0Z", "#8C4A3B") +
        P("M0 142Q60 132 200 140V150H0Z", "#A8604A") +
        `<rect x="106" y="122" width="62" height="40" rx="2" fill="#F7E6D2"/>` +
        P("M102 122L137 106L172 122Z", "#7A3528") +
        `<rect x="114" y="134" width="46" height="28" fill="#4A2A28"/>` +
        plane("piston", 137, 150, 1.7, 0, "#FFF") +
        tower(74, 78, 21, 19, 166) +
        `<rect x="0" y="164" width="200" height="50" fill="#3A2530"/>`;
    if (i === 2) {
      for (const [x, y, w] of [
        [44, 52, 26],
        [150, 76, 30],
        [134, 44, 16],
      ] as const)
        s += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="6" fill="#fff" opacity=".55"/>`;
      s +=
        P("M0 158H200V212H0Z", "#2E5F4C") + P("M20 158Q62 140 100 150T180 158Z", "#4E8F6C") + tower(100, 62, 30, 25, 176) + plane("airliner", 152, 112, 1.3, 62, "#fff");
    }
    if (i === 3)
      s +=
        starry(26, 11, 90) +
        P(
          "M12 168V146Q62 112 112 138T196 132V168Z",
          g.lin([
            [0, "#FFE2A0"],
            [1, "#E08A2E"],
          ]),
        ) +
        L("M30 168V140M50 168V131M70 168V127M90 168V130M112 168V138M134 168V138M156 168V134M176 168V132", "#0E1838", 2) +
        P("M10 146Q62 106 114 134T198 128L198 134Q160 130 114 141Q62 116 10 153Z", "#DCE5F2") +
        tower(142, 56, 19, 17, 140) +
        `<rect x="0" y="166" width="200" height="50" fill="#0A1230"/>` +
        [40, 76, 112, 148]
          .map(
            (x) =>
              P(`M${x - 9} 170L${x + 2} 170L${x + 12} 148L${x + 18} 148L${x + 14} 172Z`, "#F1F5FB") +
              P(`M${x + 5} 163L${x + 12} 148L${x + 18} 148L${x + 16} 160Z`, "#22C55E"),
          )
          .join("");
    if (i === 4) {
      s = BG(
        g.rad(
          [
            [0, "#1F4636"],
            [1, "#0A1F1B"],
          ],
          0.5,
          0.5,
          0.7,
        ),
      );
      const rw = (a: number, x: number, y: number, l: number) =>
        G(
          `translate(${x} ${y}) rotate(${a})`,
          `<rect x="${-l}" y="-7" width="${2 * l}" height="14" fill="#2C3546"/>` +
            L(`M${-l + 12} 0H${l - 12}`, "#fff", 1.3, 'stroke-dasharray="7 6"') +
            L(`M${-l} -7H${l}M${-l} 7H${l}`, "#FFD27A", 1.1, 'stroke-dasharray=".2 6"') +
            [-4, -1.4, 1.4, 4].map((q) => L(`M${-l + 2} ${q}h7M${l - 9} ${q}h7`, "#fff", 1.2)).join(""),
        );
      s +=
        rw(-28, 100, 70, 92) +
        rw(-28, 100, 142, 92) +
        rw(38, 100, 106, 98) +
        C(100, 106, 17, "#43506A") +
        C(
          100,
          106,
          11,
          g.rad([
            [0, "#FFE9AE"],
            [1, "#F2A93B"],
          ]),
        ) +
        [0, 60, 120, 180, 240, 300]
          .map((a) => plane("airliner", 100 + Math.cos((a * pi) / 180) * 25, 106 + Math.sin((a * pi) / 180) * 25, 0.62, a - 90, "#fff"))
          .join("");
    }
    if (i === 5) {
      s += starry(20, 3, 200) + globe(g, "atlantic", 100, 104, 68, { sea: ["#23407E", "#0B1A44", "#040A1E"], land: ["#41619F", "#22396F"], rim: "#FFC77A", grid: 0.1 });
      const q: [number, number][] = [
        [126, 64],
        [140, 72],
        [132, 82],
        [118, 74],
        [150, 92],
        [146, 110],
        [56, 78],
        [48, 94],
        [66, 92],
        [60, 112],
        [78, 128],
        [130, 128],
        [112, 50],
        [92, 62],
        [80, 148],
        [138, 140],
      ];
      const E: [number, number][] = [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 4],
        [4, 5],
        [2, 5],
        [0, 6],
        [3, 8],
        [6, 7],
        [6, 8],
        [8, 9],
        [9, 10],
        [0, 12],
        [3, 13],
        [12, 13],
        [13, 6],
        [10, 14],
        [5, 11],
        [11, 15],
        [11, 10],
        [2, 9],
        [4, 15],
      ];
      for (const [a, b] of E) {
        const [x, y] = q[a]!,
          [z, w] = q[b]!,
          l = Math.hypot(z - x, w - y);
        s += L(`M${x} ${y}Q${f1((x + z) / 2 + (100 - (x + z) / 2) * -0.12)} ${f1((y + w) / 2 - l * 0.26)} ${z} ${w}`, "#FFD27A", 1, 'opacity=".85"');
      }
      for (const [x, y] of q)
        s +=
          C(
            x,
            y,
            6,
            g.rad([
              [0, "#FFE2A0", 0.9],
              [1, "#FFB347", 0],
            ]),
          ) + C(x, y, 1.7, "#fff");
    }
    return s;
  },
  countries(g, i) {
    const v = (["europe", "africa", "americas", "asia", "pacific", "atlantic"] as const)[i]!,
      bg = [
        ["#0E3A4A", "#05161F"],
        ["#4A2A10", "#1A0D05"],
        ["#0F4038", "#04171A"],
        ["#47152A", "#17060F"],
        ["#0D2F5C", "#040E22"],
        ["#3A0E16", "#120306"],
      ][i]!,
      land = ([
        ["#DFF3C8", "#6FAE62"],
        ["#FFE0A0", "#D08A2F"],
        ["#CFF5DA", "#3FA876"],
        ["#FFD6C2", "#D2644A"],
        ["#D5F3FF", "#4BA9D8"],
        ["#FFF1C4", "#D9A23A"],
      ] as [string, string][])[i]!;
    let s =
      BG(
        g.rad(
          [
            [0, bg[0]!],
            [1, bg[1]!],
          ],
          0.5,
          0.45,
          0.7,
        ),
      ) + rays(100, 104, 32, 130, "#fff", 0.045);
    if (i === 5)
      s += laurel(
        100,
        104,
        72,
        g.lin([
          [0, "#FFF0BE"],
          [1, "#C98A2B"],
        ]),
        9,
      );
    s += globe(g, v, 100, i === 5 ? 108 : 104, i === 5 ? 48 : 60, {
      land,
      sea: i === 5 ? ["#7A2638", "#3D0D1B", "#17040A"] : undefined,
      rim: i === 5 ? "#FFD98A" : "#9CC9FF",
    });
    const pin = (x: number, y: number) =>
      C(
        x,
        y + 0.5,
        5,
        g.rad([
          [0, "#fff", 0.8],
          [1, "#fff", 0],
        ]),
      ) +
      P(
        `M${x} ${y}C${x - 1.5} ${y - 4.5} ${x - 5} ${y - 6.5} ${x - 5} ${y - 10.5}A5 5 0 0 1 ${x + 5} ${y - 10.5}C${x + 5} ${y - 6.5} ${x + 1.5} ${y - 4.5} ${x} ${y}Z`,
        "#FF4B55",
        'stroke="#fff" stroke-width="1"',
      ) +
      C(x, y - 10.5, 1.8, "#fff");
    const pins: [number, number][] = ([
      [
        [92, 104],
        [78, 86],
        [108, 120],
      ],
      [
        [104, 118],
        [86, 84],
        [120, 142],
        [74, 120],
      ],
      [
        [78, 84],
        [116, 128],
        [92, 104],
        [124, 152],
        [70, 100],
      ],
      [
        [88, 92],
        [120, 84],
        [108, 122],
        [74, 112],
        [134, 112],
        [98, 68],
      ],
      [
        [92, 118],
        [124, 100],
        [74, 90],
        [132, 134],
        [104, 82],
        [80, 142],
        [116, 142],
      ],
      [],
    ] as [number, number][][])[i]!;
    for (const [x, y] of pins) s += pin(x, y);
    if (i === 5)
      s +=
        P(
          "M78 42L84 53L92 38L100 51L108 38L116 53L122 42L119 60H81Z",
          g.lin([
            [0, "#FFF3C4"],
            [1, "#C98A2B"],
          ]),
          'stroke="#7A4A10" stroke-width=".8" stroke-linejoin="round"',
        ) + [78, 92, 108, 122].map((x, k) => C(x, k % 3 ? 37 : 41, 2.6, "#FF6B7A")).join("");
    return s;
  },
  distance(g, i) {
    let s =
      BG(
        g.rad(
          [
            [0, "#14265A"],
            [1, "#03060F"],
          ],
          0.5,
          0.5,
          0.72,
        ),
      ) + starry(40, 51 + i, 200);
    const orb = (x: number, y: number, rx: number, ry: number, a: number, c: string, w: number, front = false) =>
      G(`translate(${x} ${y}) rotate(${a})`, L(front ? `M${-rx} 0A${rx} ${ry} 0 0 0 ${rx} 0` : `M${-rx} 0A${rx} ${ry} 0 0 1 ${rx} 0`, c, w, front ? "" : 'opacity=".45"'));
    const sat = (x: number, y: number, a: number, k = 1) =>
      G(
        `translate(${x} ${y}) rotate(${a}) scale(${k})`,
        `<rect x="-5" y="-4.5" width="10" height="9" rx="1.4" fill="${g.lin([
          [0, "#FFF1C4"],
          [1, "#C98A2B"],
        ])}"/>` +
          [-1, 1]
            .map(
              (m) =>
                `<rect x="${m < 0 ? -21 : 7}" y="-4" width="14" height="8" fill="#2F6FD0" stroke="#CFE4FF" stroke-width=".8"/>` +
                L(`M${m * 11.7} -4V4M${m * 16.3} -4V4`, "#CFE4FF", 0.6),
            )
            .join("") +
          L("M0 -4.5V-9", "#fff", 1) +
          P("M-4 -12Q0 -7 4 -12Z", "#fff"),
      );
    if (i < 3 || i === 4) {
      const n = [1, 3, 5, 0, 7][i]!,
        r = [46, 42, 40, 0, 36][i]!,
        R = (j: number) => r * 1.28 + j * (i === 4 ? 5.2 : 7),
        A = (j: number) => (i === 4 ? -24 + j * 0.5 : -22 + (i === 1 ? j * 34 - 10 : i === 2 ? j * 36 : 0)),
        ry = (j: number) => (i === 4 ? R(j) * 0.3 : R(j) * 0.27),
        RR = (j: number) => (i === 1 || i === 2 ? r * 1.52 : R(j));
      let b = "",
        f = "";
      for (let j = 0; j < n; j++) {
        const c = i === 4 ? ["#FFF1C4", "#F6D77A", "#F2A93B"][j % 3]! : ["#FFD27A", "#86EFAC", "#9CC9FF", "#F9A8D4", "#FDE68A"][j % 5]!;
        b += orb(100, 104, RR(j), RR(j) * 0.28, A(j), c, i === 4 ? 1.7 : 2.1);
        f += orb(100, 104, RR(j), RR(j) * 0.28, A(j), c, i === 4 ? 1.7 : 2.1  , true);
      }
      s += b + globe(g, "atlantic", 100, 104, r) + f;
      if (i === 0) s += jetS("jet", 127, 113, 1.7, 58);
      if (i === 1) s += jetS("jet", 120, 116, 1.5, 62) + jetS("jet", 66, 96, 1.2, -20);
      if (i === 2) s += sat(144, 62, -28, 0.95);
      if (i === 4) s += sat(146, 58, -28, 1) + sat(50, 146, -28, 0.8);
    }
    if (i === 3)
      s +=
        globe(g, "atlantic", 62, 156, 34) + moon(g, 124, 72, 36) + L("M80 126C96 84 60 74 84 54", "#FFD27A", 2, 'stroke-dasharray="1 5"') + jetS("jet", 82, 92, 1.9, 12);
    if (i === 5)
      s +=
        globe(g, "atlantic", 62, 142, 30) +
        moon(g, 138, 66, 27) +
        L("M66 104C72 60 100 36 132 34", "#FFD27A", 2.2) +
        L("M166 78C168 122 136 160 98 156", "#86EFAC", 2.2) +
        jetS("jet", 94, 54, 1.8, 52) +
        jetS("jet", 146, 134, 1.8, 232) +
        spark(40, 52, 6) +
        spark(100, 104, 5, "#fff", 0.7);
    return s;
  },
  longest(g, i) {
    const sky = [
      ["#2F86D6", "#CBEBFF"],
      ["#33246B", "#FF9A62"],
      ["#060B24", "#2B4A9A"],
      ["#04101E", "#0E4C55"],
    ][i]!;
    let s = BG(
      g.lin([
        [0, sky[0]!],
        [0.62, sky[1]!],
      ]),
    );
    if (i >= 2) s += starry(40, 71 + i, 120);
    if (i === 3)
      for (const [d, c, o] of [
        ["M10 92Q56 30 104 66T196 34V74Q150 104 104 90T10 122Z", "#34D399", 0.5],
        ["M10 66Q66 14 118 46T196 14V40Q146 76 104 60T10 96Z", "#A78BFA", 0.35],
      ] as const)
        s += P(
          d,
          g.lin([
            [0, c, 0],
            [0.55, c, 1],
            [1, c, 0],
          ]),
          `opacity="${o}"`,
        );
    if (i === 1)
      s +=
        C(
          146,
          104,
          46,
          g.rad([
            [0, "#FFF4CF", 1],
            [0.4, "#FFC069", 0.5],
            [1, "#FF8A4A", 0],
          ]),
        ) + C(146, 104, 13, "#FFF4D6");
    if (i === 0)
      for (const [x, y, w] of [
        [50, 62, 24],
        [150, 48, 28],
        [128, 82, 18],
      ] as const)
        s += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="5.5" fill="#fff" opacity=".7"/>`;
    const r = [150, 128, 108, 88][i]!,
      y = [262, 240, 222, 196][i]!;
    s += globe(g, (["europe", "atlantic", "atlantic", "asia"] as const)[i]!, 100, y, r, {
      sea: i === 1 ? ["#8A5BA8", "#3A2468", "#120A2C"] : i >= 2 ? ["#2B62B4", "#0A2152", "#040A1C"] : undefined,
      rim: i === 1 ? "#FFC79A" : i === 3 ? "#86EFAC" : "#BFE0FF",
      land: i === 1 ? ["#F3C6A0", "#8C5A78"] : i >= 2 ? ["#7FA6D8", "#37598F"] : ["#CDE8B8", "#6BA56A"],
    });
    const a = [0.17, 0.3, 0.46, 0.68][i]!,
      p = (q: number): [number, number] => [100 + Math.sin(q) * r, y - Math.cos(q) * r],
      A = p(-a),
      B = p(a),
      top = y - r * [1.13, 1.2, 1.32, 1.52][i]!,
      cy = 2 * top - (A[1]! + B[1]!) / 2;
    s +=
      L(`M${f1(A[0]!)} ${f1(A[1]!)}Q100 ${f1(cy)} ${f1(B[0]!)} ${f1(B[1]!)}`, "#000", 4.5, 'opacity=".22"') +
      L(`M${f1(A[0]!)} ${f1(A[1]!)}Q100 ${f1(cy)} ${f1(B[0]!)} ${f1(B[1]!)}`, "#FFD27A", 2.5);
    for (const q of [A, B])
      s +=
        C(
          q[0]!,
          q[1]!,
          8,
          g.rad([
            [0, "#FFE2A0", 0.95],
            [1, "#FFB347", 0],
          ]),
        ) + C(q[0]!, q[1]!, 3, "#fff");
    return s + jetS((["jet", "jet", "airliner", "heavy"] as const)[i]!, 100, top, [2.2, 2.2, 2.1, 2][i]!, 90);
  },
  types(g, i) {
    const bg = [
      ["#3C8FDB", "#123D78"],
      ["#2C7C8C", "#0B2F3E"],
      ["#55439E", "#1A1145"],
      ["#7D5A1E", "#211304"],
    ][i]!;
    let s =
      BG(
        g.rad(
          [
            [0, bg[0]!],
            [1, bg[1]!],
          ],
          0.5,
          0.35,
          0.75,
        ),
      ) + rays(100, 30, 40, 220, "#fff", 0.05);
    const K: Plan[] = ["glider", "piston", "turboprop", "jet", "airliner", "heavy"];
    const put = (t: Plan, x: number, y: number, k: number) => {
      s +=
        P(
          `M${x - 0.9 * k} ${y + 9 * k}L${x - 0.3 * k} ${y + 26 * k}H${x + 0.3 * k}L${x + 0.9 * k} ${y + 9 * k}Z`,
          g.lin([
            [0, "#fff", 0.45],
            [1, "#fff", 0],
          ]),
        ) + jetS(t, x, y, k, 0);
    };
    if (i === 0)
      for (const [t, x, y, k] of [
        ["jet", 100, 74, 2.9],
        ["piston", 62, 122, 2.3],
        ["turboprop", 138, 122, 2.3],
      ] as const)
        put(t, x, y, k);
    if (i === 1)
      for (const [t, x, y, k] of [
        ["airliner", 100, 58, 2.2],
        ["jet", 70, 92, 1.9],
        ["turboprop", 130, 92, 1.9],
        ["piston", 46, 130, 1.8],
        ["glider", 154, 130, 1.5],
      ] as const)
        put(t, x, y, k);
    if (i >= 2) {
      const rows = i === 2 ? [1, 2, 3, 4] : [2, 3, 4, 5, 4, 2],
        h = i === 2 ? 29 : 20.5,
        y0 = i === 2 ? 54 : 52;
      let n = 0;
      rows.forEach((c, r) => {
        for (let q = 0; q < c; q++) {
          const t = K[i === 2 ? [5, 4, 4, 3, 3, 2, 2, 1, 1, 0][n]! : [5, 5, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 2, 1, 1, 1, 1, 0, 0][n]!]!,
            k = i === 2 ? 1.32 : 0.94;
          s += jetS(t, 100 + (q - (c - 1) / 2) * (i === 2 ? 32 : 24.5), y0 + r * h, t === "glider" ? k * 0.8 : k, 0, i === 3 ? "#FFE9B0" : "#fff");
          n++;
        }
      });
    }
    return s;
  },
  signed(g, i) {
    const paper = g.lin([
        [0, "#FFFDF6"],
        [1, "#E3D9C0"],
      ]),
      gold = g.lin(
        [
          [0, "#FFF3C4"],
          [0.45, "#E8B84C"],
          [1, "#8E5E14"],
        ],
        0,
        0,
        1,
        1,
      );
    let s = BG(
      g.rad(
        [
          [0, ["#2A5B7C", "#7A2638", "#1F5A46", "#4A3210"][i]!],
          [1, ["#0C2233", "#2A0A14", "#07241B", "#140B02"][i]!],
        ],
        0.5,
        0.4,
        0.72,
      ),
    );
    const nib = (x: number, y: number, a: number, k: number, m: string) =>
      G(
        `translate(${x} ${y}) rotate(${a}) scale(${k})`,
        P("M0 0L-10 -26Q-12 -36 -7 -44H7Q12 -36 10 -26Z", m, 'stroke="#3A2408" stroke-width=".8" stroke-linejoin="round"') +
          L("M0 -2V-24", "#3A2408", 1) +
          C(0, -26, 2.6, "#3A2408") +
          `<rect x="-7.6" y="-51" width="15.2" height="8" rx="1.5" fill="${gold}"/>` +
          P(
            "M-7 -51H7L9 -108H-9Z",
            g.lin(
              [
                [0, "#3B4A66"],
                [0.4, "#131C2F"],
                [1, "#05080F"],
              ],
              0,
              0,
              1,
              0,
            ),
          ) +
          L("M-3.6 -54L-4.8 -106", "#fff", 1.3, 'opacity=".35"'),
      );
    const sig = (x: number, y: number, k: number, c: string) =>
      G(
        `translate(${x} ${y}) scale(${k})`,
        L("M0 0C8 -22 20 -26 16 -8C13 6 4 8 10 -2C18 -16 26 -12 24 -2C23 6 30 2 34 -6C38 -14 42 -6 40 0C39 6 48 -2 52 -6C58 -10 56 4 62 0C70 -6 78 -4 92 -8", c, 2.2),
      );
    const wings = (y: number, k: number, m: string) =>
      G(
        `translate(100 ${y}) scale(${k})`,
        [-1, 1]
          .map((q) =>
            [0, 1, 2, 3]
              .map((n) =>
                P(
                  `M${q * 9} ${-4 + n * 4}C${q * 22} ${-9 + n * 4} ${q * (40 - n * 6)} ${-10 + n * 5} ${q * (50 - n * 9)} ${-12 + n * 6}C${q * (44 - n * 8)} ${-2 + n * 5} ${q * 24} ${1 + n * 3.4} ${q * 9} ${n * 4}Z`,
                  m,
                  'stroke="#000" stroke-opacity=".25" stroke-width=".5"',
                ),
              )
              .join(""),
          )
          .join("") + C(0, 2, 11, m, 'stroke="#000" stroke-opacity=".3" stroke-width=".7"'),
      );
    const wax = (x: number, y: number, r: number) => {
      let d = "";
      for (let q = 0; q < 40; q++) {
        const a = (q / 40) * 2 * pi,
          e = r * (1 + 0.055 * Math.sin(a * 5 + 1) + 0.035 * Math.sin(a * 9));
        d += (q ? "L" : "M") + f1(x + Math.cos(a) * e) + " " + f1(y + Math.sin(a) * e);
      }
      return (
        P(d + "Z", "#000", 'opacity=".3" transform="translate(2 4)"') +
        P(
          d + "Z",
          g.rad(
            [
              [0, "#FF7A6E"],
              [0.5, "#D22B35"],
              [1, "#7B0E1B"],
            ],
            0.34,
            0.28,
            0.85,
          ),
        ) +
        C(
          x,
          y,
          r * 0.76,
          g.rad(
            [
              [0, "#B01C2A"],
              [1, "#E2434A"],
            ],
            0.34,
            0.28,
            0.9,
          ),
        ) +
        L(`M${x - r * 0.62} ${y - r * 0.5}A${r * 0.8} ${r * 0.8} 0 0 1 ${x + r * 0.1} ${y - r * 0.79}`, "#fff", 1.8, 'opacity=".55"')
      );
    };
    if (i === 0)
      s +=
        G(
          "rotate(-7 100 110)",
          `<rect x="44" y="64" width="112" height="86" rx="4" fill="#000" opacity=".25" transform="translate(3 4)"/><rect x="44" y="64" width="112" height="86" rx="4" fill="${paper}"/>` +
            L("M56 80H132M56 90H144M56 100H120", "#B9AE93", 2.4) +
            L("M56 136H144", "#8E8468", 1) +
            sig(60, 130, 0.8, "#1B3E8F"),
        ) + nib(138, 122, 34, 0.86, gold);
    if (i === 1)
      s +=
        wax(100, 104, 54) +
        wings(
          100,
          0.82,
          g.lin([
            [0, "#FFB3A8"],
            [1, "#A31826"],
          ]),
        ) +
        P("M100 92L103 99H110L104.500 103.500L106.500 110L100 106L93.500 110L95.500 103.500L90 99H97Z", "#FFD6CF");
    if (i === 2)
      s +=
        laurel(100, 104, 62, gold, 9) +
        wax(100, 104, 38) +
        wings(
          100,
          0.56,
          g.lin([
            [0, "#FFB3A8"],
            [1, "#A31826"],
          ]),
        ) +
        C(100, 101, 3, "#FFD6CF");
    if (i === 3)
      s +=
        rays(100, 104, 36, 130, "#FFD98A", 0.14) +
        laurel(100, 106, 66, gold, 10) +
        nib(100, 158, 0, 1.02, gold) +
        sig(56, 160, 0.95, "#FFE9B0") +
        spark(64, 66, 7, "#FFF3C4") +
        spark(140, 84, 5, "#FFF3C4") +
        spark(132, 52, 4, "#FFF3C4");
    return s;
  },
};
