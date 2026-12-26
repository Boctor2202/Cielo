import { PageLd } from "@/components/marketing/PageLd";
import { seoMeta } from "@/content/seo-meta";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/components/marketing/sections";
import { FounderBlock } from "@/components/marketing/Trust";
import { JsonLd } from "@/components/JsonLd";
import { SITE } from "@/config/site";
import { authorLd, organizationLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = seoMeta("/a-propos", locale);
  return pageMeta(locale, "/a-propos", { title: m.title, description: m.description });
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const f = await getTranslations("footer");
  const c = SITE.company;
  return (
    <>
      <PageLd route="/a-propos" locale={locale} />
      <JsonLd nodes={[organizationLd(), authorLd(locale)]} />
      <PageHeader title={t("title")} subtitle={t("lead")} />
      <FounderBlock />
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight">{t("who")}</h2>
        <p className="mt-4 leading-relaxed text-muted">
          {locale === "fr" ? c.legalName : c.legalNameEn}
          <br />
          {c.address}
          <br />
          {c.registration}
        </p>
        <p className="mt-3 text-sm">
          <Link href="/legal/mentions-legales" className="font-semibold text-accent">{f("legalNotice")}</Link>
        </p>
        <h2 className="mt-12 text-2xl font-bold tracking-tight">{t("contact")}</h2>
        <p className="mt-4 leading-relaxed">
          {t("contactText", { email: SITE.contactEmail })}
        </p>
        <p className="mt-6">
          <Link href="/contact" className="btn btn-secondary">{f("contact")}</Link>
        </p>
      </section>
    </>
  );
}
