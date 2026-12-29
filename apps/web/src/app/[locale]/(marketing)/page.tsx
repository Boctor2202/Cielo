import { preload } from "react-dom";
import { PageLd } from "@/components/marketing/PageLd";
import { seoMeta } from "@/content/seo-meta";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/JsonLd";
import { faqLd, organizationLd, pageMeta, SITE_URL, softwareLd } from "@/lib/seo";
import { Faq, OwnershipBlock } from "@/components/marketing/sections";
import { Pricing } from "@/components/marketing/Pricing";
import { FounderBlock, ThirdPartyProof } from "@/components/marketing/Trust";
import { SkyShell } from "@/components/marketing/sky/SkyShell";
import { SkyDay, SkyDusk, SkyEnd, SkyHero, SkyMore, SkyNight, SkyPanel, skySerif, SkyPocket, SkySwitch, SkyTestimonials } from "@/components/marketing/sky/SkyHome";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = seoMeta("/", locale);
  return pageMeta(locale, "/", { title: m.title, description: m.description });
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("seo.home");
  // the day sky is the largest thing on the first screen, and a CSS background: asked for before the styles are read
  preload("/immersive/sky/day-1200.webp", { as: "image", imageSrcSet: "/immersive/sky/day-1200.webp 1x, /immersive/sky/day-2400.webp 2x", fetchPriority: "high" });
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
      {/* the pilot's day, from day to night: the sky changes behind the sections as the page scrolls */}
      <SkyShell className={`-mt-16 pt-16 ${skySerif}`}>
        <SkyHero />
        <ThirdPartyProof />
        <SkyDay />
        <SkyDusk />
        <SkyNight />
        <SkyPocket />
        <SkyMore />
        <SkySwitch />
        <SkyTestimonials />
        <SkyPanel id="pricing">
          <Pricing />
        </SkyPanel>
        <SkyPanel>
          <OwnershipBlock />
          <FounderBlock short />
          <Faq />
        </SkyPanel>
        <SkyEnd />
      </SkyShell>
    </>
  );
}
