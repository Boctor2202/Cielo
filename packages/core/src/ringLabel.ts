/**
 * Letters laid one by one on a circle (the "ASK ROGER" lettering over Roger's button): every glyph sits on the same
 * radius, upright along the rim, with even spacing from approximate advance widths, so the gap to the button is the
 * same all along (text-on-path renderers bend each letter's baseline differently).
 */
const ADVANCE: Record<string, number> = { A: 0.7, S: 0.66, K: 0.69, " ": 0.3, R: 0.7, O: 0.76, G: 0.76, E: 0.62 };
export function ringLetters(text: string, o: { cx: number; cy: number; r: number; fontSize: number; letterSpacing: number }) {
  const w = [...text].map((ch) => (ADVANCE[ch] ?? 0.68) * o.fontSize);
  const total = w.reduce((a, b) => a + b, 0) + o.letterSpacing * (w.length - 1);
  let cursor = -total / 2;
  return [...text].map((ch, i) => {
    const mid = cursor + w[i]! / 2;
    cursor += w[i]! + o.letterSpacing;
    const a = mid / o.r; // radians from the top, clockwise
    return { ch, x: o.cx + o.r * Math.sin(a), y: o.cy - o.r * Math.cos(a), deg: (a * 180) / Math.PI };
  });
}
