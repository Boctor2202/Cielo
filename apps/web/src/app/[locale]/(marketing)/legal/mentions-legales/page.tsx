import { seoMeta } from "@/content/seo-meta";
import type { Locale } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { LEGAL } from "@/content/legal";
import { pageMeta } from "@/lib/seo";
import { LegalPage } from "../LegalPage";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const locale = (await params).locale;
  const m = seoMeta("/legal/mentions-legales", locale);
  return pageMeta(locale, "/legal/mentions-legales", { title: m.title, description: m.description });
}

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalPage locale={locale} doc="notice" />;
}
