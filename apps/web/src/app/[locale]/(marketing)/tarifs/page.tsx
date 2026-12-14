import { PageLd } from "@/components/marketing/PageLd";
import { seoMeta } from "@/content/seo-meta";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { Faq, OfferBox, OwnershipBlock, RosterFormats } from "@/components/marketing/sections";
import { Pricing } from "@/components/marketing/Pricing";
import { Testimonials, ThirdPartyProof } from "@/components/marketing/Trust";
import { faqLd, organizationLd, pageMeta, softwareLd } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = seoMeta("/tarifs", locale);
  return pageMeta(locale, "/tarifs", { title: m.title, description: m.description });
}

export default async function PricingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("seo.pricing");
  const m = (await getMessages()) as unknown as { faq: { items: { q: string; a: string }[] } };
  return (
    <>
      <PageLd route="/tarifs" locale={locale} />
      <JsonLd nodes={[organizationLd(), softwareLd(locale, t("description")), faqLd(m.faq.items)]} />
      <OfferBox />
      <Pricing asPageTitle />
      <Testimonials />
      <ThirdPartyProof />
      <RosterFormats />
      <OwnershipBlock />
      <Faq />
    </>
  );
}
