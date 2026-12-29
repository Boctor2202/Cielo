import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { SITE } from "@/config/site";
import { FOUNDER } from "@/content/founder";
import { slugIn } from "@/content/blog-slugs";

/** Public site URL (canonical links, sitemap, Open Graph). Set NEXT_PUBLIC_SITE_URL once the custom domain is live. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://geardown.app").replace(/\/$/, "");

export type Locale = (typeof routing.locales)[number];
type Href = Parameters<typeof getPathname>[0]["href"];
/** a page whose address differs from one language to another in more than its folder (blog articles) */
type HrefIn = Href | ((locale: string) => Href);
const hrefIn = (href: HrefIn, locale: string): Href => (typeof href === "function" ? href(locale) : href);

export const absolute = (href: HrefIn, locale: string) => SITE_URL + getPathname({ href: hrefIn(href, locale), locale: locale as Locale });

/** A blog article, at its address in each language. */
export const postHref = (slug: string) => (locale: string) => ({ pathname: "/blog/[slug]" as const, params: { slug: slugIn(slug, locale) } });

/** Canonical URL plus hreflang alternates (the page's languages, every one by default, and x-default) for one page. */
export function alternatesFor(href: HrefIn, locale: string, locales: readonly string[] = routing.locales): Metadata["alternates"] {
  return {
    canonical: absolute(href, locale),
    languages: {
      ...Object.fromEntries(locales.map((l) => [l, absolute(href, l)])),
      "x-default": absolute(href, routing.defaultLocale),
    },
  };
}

const OG_LOCALE: Record<string, string> = { en: "en_GB", fr: "fr_FR", es: "es_ES", de: "de_DE" };

export const ogImage = (locale: string) => ({ url: `${SITE_URL}/og/geardown-${locale === "en" ? "en" : "fr"}.jpg`, width: 1200, height: 630, alt: "Geardown" });

/** Full metadata for a public page: title, description, canonical, hreflang, Open Graph and Twitter card. */
export function pageMeta(
  locale: string,
  href: HrefIn,
  { title, description, noindex, type = "website", absoluteTitle, locales }: { title: string; description?: string; noindex?: boolean; type?: "website" | "article"; absoluteTitle?: boolean; /** languages the page is really written in, for hreflang (default: all) */ locales?: readonly string[] },
): Metadata {
  const url = absolute(href, locale);
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: alternatesFor(href, locale, locales),
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: { title, description, url, siteName: SITE.name, type, locale: OG_LOCALE[locale] ?? "en_GB", images: [ogImage(locale)] },
    twitter: { card: "summary_large_image", title, description, images: [ogImage(locale).url] },
  };
}

/**
 * A page title before the " · Geardown" suffix the layout adds. Search results show 30-60 characters, so the
 * page's own part should be 19-49: anything outside that range is reported at build time instead of cut silently.
 */
export function seoTitle(title: string, where: string) {
  if (process.env.NODE_ENV !== "production" && (title.length < 19 || title.length > 49)) {
    console.warn(`[seo] title of ${where} is ${title.length} characters (want 19-49 before " · Geardown"): ${title}`);
  }
  return title;
}

/* ---------- structured data (schema.org) ---------- */

/** The person behind the articles (the site's publisher, named in the legal notice). */
export function authorLd(locale: string) {
  return { "@type": "Person", name: SITE.company.publisher, jobTitle: FOUNDER.text[locale as Locale]?.role ?? FOUNDER.text.en.role, image: SITE_URL + FOUNDER.photo, url: absolute("/a-propos", locale), worksFor: { "@id": `${SITE_URL}/#organization` } };
}

export function organizationLd() {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE.name,
    // "Geardown" is also the phrase "gear down": the alternate names tie the brand to what it is
    alternateName: ["Geardown pilot logbook", "Geardown app"],
    description: "Geardown publishes an electronic pilot logbook for professional pilots, on the web and on iPhone.",
    url: SITE_URL,
    logo: `${SITE_URL}/icon.svg`,
    email: SITE.contactEmail,
    // the company's own profiles only (LinkedIn page, Instagram account, App Store listing)
    sameAs: SITE.sameAs,
  };
}

/** The page itself: its headline is the title shown in search results. */
export function webPageLd(locale: string, href: Href, title: string, description: string) {
  const url = absolute(href, locale);
  return {
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    name: title,
    headline: title,
    description,
    url,
    mainEntityOfPage: url,
    image: ogImage(locale).url,
    inLanguage: locale,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

export function softwareLd(locale: string, description: string) {
  const p = SITE.pricing;
  const offer = (name: string, price: number, unit: "MON" | "ANN") => ({
    "@type": "Offer",
    name,
    price: price.toFixed(2),
    priceCurrency: p.currency,
    priceSpecification: { "@type": "UnitPriceSpecification", price: price.toFixed(2), priceCurrency: p.currency, unitCode: unit },
    url: absolute("/tarifs", locale),
  });
  return {
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/#app`,
    name: SITE.name,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: locale === "fr" ? "Carnet de vol électronique" : "Electronic pilot logbook",
    operatingSystem: "Web, iOS",
    description,
    url: absolute("/", locale),
    inLanguage: [...routing.locales],
    publisher: { "@id": `${SITE_URL}/#organization` },
    offers: [
      offer("Basic (yearly)", p.basic.yearly, "ANN"),
      offer("Max (yearly)", p.premium.yearly, "ANN"),
      ...(p.basic.monthly ? [offer("Basic", p.basic.monthly, "MON")] : []),
      ...(p.premium.monthly ? [offer("Max", p.premium.monthly, "MON")] : []),
    ],
  };
}

/** A free calculator page, as a web application anyone can use. */
export function toolLd(locale: string, href: Parameters<typeof absolute>[0], name: string, description: string) {
  return {
    "@type": "WebApplication",
    name,
    description,
    url: absolute(href, locale),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Web",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    publisher: { "@id": `${SITE_URL}/#organization` },
    inLanguage: locale,
  };
}

export function faqLd(items: { q: string; a: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
}

export function breadcrumbLd(items: { name: string; url: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}

/** Serialises a JSON-LD graph safely for a <script> tag. */
export function ldJson(...nodes: object[]) {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
}
