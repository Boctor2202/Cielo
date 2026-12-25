import { describe, expect, it } from "vitest";
import { SEO_META } from "../src/content/seo-meta";
import { POSTS } from "../src/content/blog";
import { VS_PAGES } from "../src/content/vs";
import { FEATURE_TITLES } from "../src/content/feature-meta";

// search titles: 19-49 characters before the " · Geardown" suffix (30-60 in results); descriptions 110-160
const all = [
  ...Object.entries(SEO_META).flatMap(([route, byLocale]) => Object.entries(byLocale).map(([l, m]) => ({ where: `${l} ${route}`, ...m }))),
  ...POSTS.flatMap((p) => (["fr", "en"] as const).map((l) => ({ where: `${l} blog/${p.slug}`, title: p[l].seoTitle ?? p[l].title, description: p[l].description ?? p[l].excerpt }))),
];
const featureTitles = Object.entries(FEATURE_TITLES).flatMap(([k, m]) => Object.entries(m).map(([l, title]) => ({ where: `${l} feature ${k}`, title })));
const vs = VS_PAGES.flatMap((p) => (["fr", "en"] as const).map((l) => ({ where: `${l} vs/${p.slug}`, description: p[l].description })));

describe("page titles and descriptions", () => {
  it.each(all)("$where", ({ title, description }) => {
    expect(title.length).toBeGreaterThanOrEqual(19);
    expect(title.length).toBeLessThanOrEqual(49);
    expect(description.length).toBeGreaterThanOrEqual(110);
    expect(description.length).toBeLessThanOrEqual(160);
  });
  it.each(featureTitles)("$where", ({ title }) => {
    expect(title.length).toBeGreaterThanOrEqual(19);
    expect(title.length).toBeLessThanOrEqual(49);
  });
  it.each(vs)("$where", ({ description }) => {
    expect(description.length).toBeLessThanOrEqual(165);
  });
  it("no two pages share a title", () => {
    const titles = [...all, ...featureTitles].map((a) => a.title);
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
  });
});
