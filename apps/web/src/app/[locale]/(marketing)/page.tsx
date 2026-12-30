import { PageLd } from "@/components/marketing/PageLd";
import { seoMeta } from "@/content/seo-meta";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { faqLd, organizationLd, pageMeta, SITE_URL, softwareLd } from "@/lib/seo";
import { Home as HomePage } from "@/components/marketing/home3/Home";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = seoMeta("/", locale);
  return pageMeta(locale, "/", { title: m.title, description: m.description });
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("seo.home");
  const m = (await getMessages()) as unknown as { faq: { items: { q: string; a: string }[] } };
  return (
    <>
      <PageLd route="/" locale={locale} />
      <JsonLd
        nodes={[
          organizationLd(),
          { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: "Geardown", alternateName: ["Geardown pilot logbook", "Geardown app", "geardown.app"], inLanguage: locale, publisher: { "@id": `${SITE_URL}/#organization` } },
          softwareLd(locale, t("description")),
          faqLd(m.faq.items),
        ]}
      />
      <HomePage />
    </>
  );
}
