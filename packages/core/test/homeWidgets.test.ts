import { describe, expect, it } from "vitest";
import { dutiesAhead, widgetDues, widgetMoments } from "../src/homeWidgets";

const now = Date.parse("2026-12-28T10:00:00Z");
const at = (iso: string) => Date.parse(iso);

describe("home screen widgets", () => {
  it("change at each midnight and at each duty, for two weeks", () => {
    const m = widgetMoments(now, [at("2026-12-29T05:00:00Z"), at("2026-12-27T05:00:00Z"), at("2027-02-01T05:00:00Z")]);
    expect(m[0]).toBe(now);
    expect(m.slice(1, 4).map((x) => new Date(x).toISOString())).toEqual(["2026-12-29T00:00:00.000Z", "2026-12-29T05:00:00.000Z", "2026-12-30T00:00:00.000Z"]);
    expect(m).toHaveLength(16);
  });
  it("stay within the number of entries", () => {
    expect(widgetMoments(now, Array.from({ length: 200 }, (_, i) => now + (i + 1) * 60_000))).toHaveLength(60);
  });
  it("move on to the next duty once one has begun", () => {
    const d = [{ at: at("2026-12-30T05:00:00Z"), label: "b" }, { at: at("2026-12-29T05:00:00Z"), label: "a" }];
    expect(dutiesAhead(d, now).map((x) => x.label)).toEqual(["a", "b"]);
    expect(dutiesAhead(d, at("2026-12-29T05:00:00Z")).map((x) => x.label)).toEqual(["b"]);
  });
  it("count the days left as they go by", () => {
    const items = [{ label: "Medical", until: "2027-01-02" }, { label: "Old", until: "2026-10-01" }, { label: "IR", until: "2027-06-30" }];
    expect(widgetDues(items, now)).toEqual([{ label: "Medical", days: 5, level: "soon" }, { label: "IR", days: 184, level: "ok" }]);
    expect(widgetDues(items, at("2027-01-03T00:00:00Z"))[0]).toEqual({ label: "Medical", days: -1, level: "late" });
  });
});
