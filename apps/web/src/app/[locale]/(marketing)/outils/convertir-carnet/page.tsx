import { PageLd } from "@/components/marketing/PageLd";
import { seoMeta } from "@/content/seo-meta";
import type { Locale } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/marketing/sections";
import { JsonLd } from "@/components/JsonLd";
import { LogbookConverter } from "@/components/marketing/tools/LogbookConverter";
import { ToolFaq } from "@/components/marketing/tools/ToolFaq";
import { CONVERTER } from "@/content/converter";
import { TOOLS_INDEX } from "@/content/tools";
import { absolute, breadcrumbLd, faqLd, organizationLd, pageMeta, toolLd } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const m = seoMeta("/outils/convertir-carnet", locale);
  return pageMeta(locale, "/outils/convertir-carnet", { title: m.title, description: m.description });
}

export default async function ConverterPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const c = CONVERTER[locale];
  return (
    <>
      <PageLd route="/outils/convertir-carnet" locale={locale} />
      <JsonLd
        nodes={[
          organizationLd(),
          toolLd(locale, "/outils/convertir-carnet", c.title, seoMeta("/outils/convertir-carnet", locale).description),
          faqLd(c.faq),
          breadcrumbLd([{ name: "Geardown", url: absolute("/", locale) }, { name: TOOLS_INDEX[locale].title, url: absolute("/outils", locale) }, { name: c.title, url: absolute("/outils/convertir-carnet", locale) }]),
        ]}
      />
      <PageHeader title={c.title} subtitle={c.intro} />
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <LogbookConverter locale={locale} />
      </section>
      <ToolFaq items={c.faq} title={{ fr: "Questions fréquentes", en: "Frequently asked questions", es: "Preguntas frecuentes", de: "Häufige Fragen" }[locale]} />
    </>
  );
}
