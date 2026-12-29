import type { MetadataRoute } from "next";
import { POSTS } from "@/content/blog";
import { VS_PAGES } from "@/content/vs";
import { IMPORT_PAGES } from "@/content/imports";
import { FEATURE_KEYS, FEATURE_SLUGS } from "@/content/features";
import { absolute, postHref } from "@/lib/seo";
import { routing } from "@/i18n/routing";

/** Public pages in every language (blog posts: French and English only, the languages they are written in), each with its hreflang alternates. The app (/app) is private and left out. */
export default function sitemap(): MetadataRoute.Sitemap {
  type Href = Parameters<typeof absolute>[0];
  const pages: { href: Href; priority: number; freq: "weekly" | "monthly" | "yearly"; lastModified?: string; locales?: readonly ("fr" | "en")[] }[] = [
    { href: "/", priority: 1, freq: "weekly" },
    { href: "/fonctionnalites", priority: 0.9, freq: "monthly" },
    { href: "/pilot-logbook", priority: 0.9, freq: "monthly", locales: ["en"] as const },
    ...FEATURE_KEYS.map((k) => ({ href: { pathname: "/fonctionnalites/[slug]" as const, params: { slug: FEATURE_SLUGS[k] } }, priority: 0.8, freq: "monthly" as const })),
    { href: "/tarifs", priority: 0.9, freq: "monthly" },
    { href: "/compagnies", priority: 0.7, freq: "monthly" },
    { href: "/blog", priority: 0.7, freq: "weekly" },
    { href: "/outils", priority: 0.7, freq: "monthly" },
    { href: "/outils/convertir-carnet", priority: 0.8, freq: "monthly" },
    { href: "/outils/heures-de-nuit", priority: 0.8, freq: "monthly" },
    { href: "/outils/fdp-maximum", priority: 0.8, freq: "monthly" },
    { href: "/outils/experience-recente", priority: 0.8, freq: "monthly" },
    { href: "/contact", priority: 0.4, freq: "yearly" },
    { href: "/a-propos", priority: 0.4, freq: "yearly" },
    ...VS_PAGES.map((p) => ({ href: { pathname: "/vs/[slug]" as const, params: { slug: p.slug } }, priority: 0.6, freq: "monthly" as const, locales: ["fr", "en"] as const })),
    { href: "/importer", priority: 0.6, freq: "monthly", locales: ["fr", "en"] as const },
    ...IMPORT_PAGES.map((p) => ({ href: { pathname: "/importer/[slug]" as const, params: { slug: p.slug } }, priority: 0.6, freq: "monthly" as const, locales: ["fr", "en"] as const })),
    { href: "/vos-donnees", priority: 0.5, freq: "yearly" },
    { href: "/legal/mentions-legales", priority: 0.2, freq: "yearly" },
    { href: "/legal/confidentialite", priority: 0.2, freq: "yearly" },
    { href: "/legal/cgu", priority: 0.2, freq: "yearly" },
    { href: "/legal/cookies", priority: 0.2, freq: "yearly" },
    ...POSTS.map((p) => ({ href: postHref(p.slug), priority: 0.6, freq: "monthly" as const, lastModified: p.updated ?? p.date, locales: ["fr", "en"] as const })),
  ];
  return pages.flatMap((p) =>
    (p.locales ?? routing.locales).map((locale) => ({
      url: absolute(p.href, locale),
      // only a date we know: "now" on every page at every deploy teaches search engines to ignore the field
      ...(p.lastModified ? { lastModified: new Date(p.lastModified) } : {}),
      changeFrequency: p.freq,
      priority: p.priority,
      alternates: { languages: Object.fromEntries((p.locales ?? routing.locales).map((l) => [l, absolute(p.href, l)])) },
    })),
  );
}
