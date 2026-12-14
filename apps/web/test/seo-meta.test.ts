import { describe, expect, it } from "vitest";
import { SEO_META } from "../src/content/seo-meta";
import { POSTS } from "../src/content/blog";

// search titles: 19-49 characters before the " · Geardown" suffix (30-60 in results); descriptions 110-160
const all = [
  ...Object.entries(SEO_META).flatMap(([route, byLocale]) => Object.entries(byLocale).map(([l, m]) => ({ where: `${l} ${route}`, ...m }))),
  ...POSTS.flatMap((p) => (["fr", "en"] as const).map((l) => ({ where: `${l} blog/${p.slug}`, title: p[l].seoTitle ?? p[l].title, description: p[l].description ?? p[l].excerpt }))),
];

describe("page titles and descriptions", () => {
  it.each(all)("$where", ({ title, description }) => {
    expect(title.length).toBeGreaterThanOrEqual(19);
    expect(title.length).toBeLessThanOrEqual(49);
    expect(description.length).toBeGreaterThanOrEqual(110);
    expect(description.length).toBeLessThanOrEqual(160);
  });
  it("no two pages share a title", () => {
    const titles = all.map((a) => a.title);
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
  });
});
