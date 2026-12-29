import { PageLd } from "@/components/marketing/PageLd";
import { seoMeta } from "@/content/seo-meta";
import type { Locale } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/components/marketing/sections";
import { JsonLd } from "@/components/JsonLd";
import { CONVERTER } from "@/content/converter";
import { FDP, NIGHT, RECENCY, TOOLS_INDEX } from "@/content/tools";
import { absolute, breadcrumbLd, organizationLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const m = seoMeta("/outils", locale);
  return pageMeta(locale, "/outils", { title: m.title, description: m.description });
}

export default async function ToolsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const c = TOOLS_INDEX[locale];
  const items = [
    { href: "/outils/convertir-carnet" as const, c: CONVERTER[locale] },
    { href: "/outils/heures-de-nuit" as const, c: NIGHT[locale] },
    { href: "/outils/fdp-maximum" as const, c: FDP[locale] },
    { href: "/outils/experience-recente" as const, c: RECENCY[locale] },
  ];
  return (
    <>
      <PageLd route="/outils" locale={locale} />
      <JsonLd nodes={[organizationLd(), breadcrumbLd([{ name: "Geardown", url: absolute("/", locale) }, { name: c.title, url: absolute("/outils", locale) }])]} />
      <PageHeader title={c.title} subtitle={c.intro} />
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-2">
        {items.map(({ href, c: x }) => (
          <Link key={href} href={href} className="card group p-6 transition-colors hover:border-accent">
            <h2 className="text-xl font-bold tracking-tight group-hover:text-accent">{x.title}</h2>
            <p className="mt-2 text-muted">{x.intro}</p>
            <span className="mt-4 inline-block text-sm font-semibold text-accent">{locale === "fr" ? "Ouvrir" : "Open"} →</span>
          </Link>
        ))}
      </section>
    </>
  );
}
