import { preload } from "react-dom";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { absolute, breadcrumbLd, faqLd, organizationLd, pageMeta, softwareLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { PILOT_LOGBOOK } from "@/content/pilot-logbook";
import { SITE } from "@/config/site";
import { Pricing } from "@/components/marketing/Pricing";
import { SkyShell } from "@/components/marketing/sky/SkyShell";
import { Feature, Screen, SkyEnd, SkyHero, SkyPanel, skySerif, skyH2, SkyTestimonials } from "@/components/marketing/sky/SkyHome";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "lp" });
  // in English it is also the page for "pilot logbook app" in search results; in the other languages the home page
  // already holds those words, so this one stays out of the index and only receives the ads
  if (locale === "en") return pageMeta(locale, "/pilot-logbook", { title: PILOT_LOGBOOK.title, description: PILOT_LOGBOOK.description, locales: ["en"] });
  return pageMeta(locale, "/pilot-logbook", { title: t("metaTitle"), description: t("lead"), noindex: true, locales: ["en"] });
}

/**
 * The landing page of the "pilot logbook" ads (Google Ads, Apple-side links): the home page's look (the same sky,
 * titles and buttons), with the words of the search and a shorter path: the promise, the import of the old logbook,
 * the reviews, the prices, then the other screens.
 */
export default async function PilotLogbookLanding({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // as on the home page: the day sky is the largest thing on the first screen
  preload("/immersive/sky/day-1200.webp", { as: "image", imageSrcSet: "/immersive/sky/day-1200.webp 1x, /immersive/sky/day-2400.webp 2x", fetchPriority: "high" });
  const t = await getTranslations("lp");
  const h = await getTranslations("home2");
  const price = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(SITE.pricing.basic.yearly);
  // one sentence of a published review, word for word
  const review = SITE.testimonials.find((q) => q.name.startsWith("Alexandra"));
  const excerpt = "A real time-saver and an excellent tool for tracking your aviation experience!";
  const quote = review?.quote.includes(excerpt) ? { text: excerpt, name: `${review.name} · ${review.role.split(" · ")[0]}`, rating: review.rating } : undefined;
  return (
    <>
      {locale === "en" && (
        <JsonLd
          nodes={[
            organizationLd(),
            softwareLd(locale, PILOT_LOGBOOK.description),
            faqLd(PILOT_LOGBOOK.faq),
            breadcrumbLd([{ name: "Geardown", url: absolute("/", locale) }, { name: "Pilot logbook app", url: absolute("/pilot-logbook", locale) }]),
          ]}
        />
      )}
      <SkyShell className={`-mt-16 pt-16 ${skySerif}`}>
        <SkyHero copy={{ keyword: t("eyebrow"), title: t("title"), subtitle: t("lead"), note: t("note").replace("%PRICE%", price), cta: t("cta"), quote }} />
        <Feature title={h("steps.import.title")} text={h("steps.import.text")} points={(t.raw("points") as string[]).slice(0, 2)} shot={<Screen name="import" alt={h("steps.import.label")} />} />
        <SkyTestimonials />
        <SkyPanel id="pricing">
          <Pricing />
        </SkyPanel>
        <Feature flip title={h("demo.title")} text={h("demo.text")} points={(t.raw("points") as string[]).slice(2)} shot={<Screen name="logbook" alt={h("showcase.logbook.tab")} float={-1} />} />
        <Feature mark="dusk" title={h("steps.licences.title")} text={h("steps.licences.text")} shot={<Screen dark name="licenses" alt={h("steps.licences.label")} />} />
        <Feature mark="night" flip title={h("steps.map.title")} text={h("steps.map.text")} shot={<Screen dark name="map" alt={h("steps.map.label")} float={-1} />} />
        {locale === "en" && (
          <section className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
            <h2 className={skyH2}>Questions pilots ask before choosing a logbook app</h2>
            <div className="mt-8 divide-y divide-white/15 border-y border-white/15">
              {PILOT_LOGBOOK.faq.map((i) => (
                <div key={i.q} className="py-5">
                  <h3 className="text-lg font-semibold">{i.q}</h3>
                  <p className="mt-1.5 leading-relaxed text-white/80">{i.a}</p>
                </div>
              ))}
            </div>
            <h2 className="mt-12 text-2xl font-semibold">Compare, import, check</h2>
            <ul className="mt-4 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
              {PILOT_LOGBOOK.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="text-white/85 underline underline-offset-4 hover:text-white">{l.label}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <SkyEnd />
        <p className="flex flex-wrap justify-center gap-x-8 gap-y-3 px-5 pb-16 text-sm text-white/75">
          <Link href={{ pathname: "/connexion", query: { demo: "1" } }} className="underline underline-offset-4 hover:text-white">{t("ctaDemo")}</Link>
          <Link href="/" className="underline underline-offset-4 hover:text-white">{t("more")}</Link>
        </p>
      </SkyShell>
    </>
  );
}
