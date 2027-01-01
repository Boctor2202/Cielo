import { describe, expect, it } from "vitest";
import { badgeEmblemSvg, DISCOVERY_SERIES, HOUR_LEVELS, plaqueOf, tierOfRank, wingsSvg } from "../src";

const every = DISCOVERY_SERIES.flatMap((s) => s.steps.map((st, i) => ({ series: s.series, id: st.id, rank: i + 1, of: s.steps.length, tier: tierOfRank(i + 1, s.steps.length) })));
const documents = [
  ...every.flatMap((b) => [false, true].map((locked) => badgeEmblemSvg({ ...b, locked }))),
  ...HOUR_LEVELS.flatMap((l) => [false, true].map((locked) => wingsSvg({ ...l, locked }))),
];

describe("the badge drawings", () => {
  it("draws every badge and every level, each one different", () => {
    expect(new Set(documents).size).toBe(documents.length);
    for (const svg of documents) expect(svg).not.toMatch(/NaN|undefined|null/);
  });
  it("uses only what the app's SVG renderer draws: no text, filter, mask or nested svg", () => {
    for (const svg of documents) {
      expect(svg).not.toMatch(/<(text|filter|mask|image|use|style)\b/);
      expect(svg.match(/<svg/g)).toHaveLength(1);
    }
  });
  it("defines each gradient and clip path once, and every one it refers to", () => {
    for (const svg of documents) {
      const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(ids).size).toBe(ids.length);
      for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(ref);
    }
  });
  it("stays light enough for a phone", () => {
    for (const svg of documents) expect(svg.length).toBeLessThan(32_000);
  });
  it("prints the target on the plaque", () => {
    expect(plaqueOf("landings", "landings10000")).toBe("10 000");
    expect(plaqueOf("distance", "earthLap25")).toBe("× 25");
    expect(plaqueOf("distance", "toTheMoon")).toBe("207 560");
    expect(plaqueOf("night", "firstNight")).toBeUndefined();
  });
});
