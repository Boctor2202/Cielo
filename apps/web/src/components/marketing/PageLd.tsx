import { JsonLd } from "@/components/JsonLd";
import { seoMeta, type SeoRoute } from "@/content/seo-meta";
import { organizationLd, webPageLd } from "@/lib/seo";

/** Organization and WebPage structured data for a site page, from the same title and description as its metadata. */
export function PageLd({ route, locale }: { route: SeoRoute; locale: string }) {
  const m = seoMeta(route, locale);
  return <JsonLd nodes={[organizationLd(), webPageLd(locale, route, `${m.title} · Geardown`, m.description)]} />;
}
