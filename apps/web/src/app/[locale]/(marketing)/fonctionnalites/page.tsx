import { PageLd } from "@/components/marketing/PageLd";
import { seoMeta } from "@/content/seo-meta";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CtaBand, Features, PageHeader } from "@/components/marketing/sections";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = seoMeta("/fonctionnalites", locale);
  return pageMeta(locale, "/fonctionnalites", { title: m.title, description: m.description });
}

export default async function FeaturesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("features");
  return (
    <>
      <PageLd route="/fonctionnalites" locale={locale} />
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Features detailed />
      <CtaBand />
    </>
  );
}
