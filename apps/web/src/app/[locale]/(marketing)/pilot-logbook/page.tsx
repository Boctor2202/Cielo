import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { absolute, breadcrumbLd, faqLd, organizationLd, pageMeta, softwareLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { PILOT_LOGBOOK } from "@/content/pilot-logbook";
import { IosAppCta } from "@/components/marketing/IosAppCta";
import { StoreBadges } from "@/components/marketing/sections";
import { HeroScreens, PhoneCycle } from "@/components/marketing/HomeV2";
import { Pricing } from "@/components/marketing/Pricing";
import { Shot } from "@/components/marketing/Shot";
import { SkyTestimonials } from "@/components/marketing/sky/SkyHome";
import { TRIAL_DAYS } from "@/i18n/trial";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "lp" });
  // in English it is also the page for "pilot logbook app" in search results; in the other languages the home page
  // already holds those words, so this one stays out of the index and only receives the ads
  if (locale === "en") return pageMeta(locale, "/pilot-logbook", { title: PILOT_LOGBOOK.title, description: PILOT_LOGBOOK.description, locales: ["en"] });
  return pageMeta(locale, "/pilot-logbook", { title: t("metaTitle"), description: t("lead"), noindex: true, locales: ["en"] });
}

/**
 * The landing page of the "pilot logbook" ads (Google Ads, Apple-side links): the promise, the button and the app in
 * sight without scrolling (the App Store first on an iPhone), then the real screens, the reviews and the prices.
 */
export default async function PilotLogbookLanding({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("lp");
  const h = await getTranslations("home2");
  const fill = (s: string) => s.replace(/%TRIAL%/g, String(TRIAL_DAYS));
  const cta = (
    <div className="flex flex-wrap gap-3">
      <Link href="/inscription" className="btn min-h-12 !bg-[#22c55e] !px-6 text-base !text-[#0a1626] hover:!bg-[#86efac]">
        {fill(t("ctaWeb"))} <ArrowRight size={18} aria-hidden />
      </Link>
      <Link href={{ pathname: "/connexion", query: { demo: "1" } }} className="btn min-h-12 border border-white/25 !px-6 text-base text-white hover:border-white/60 hover:bg-white/10">
        {t("ctaDemo")}
      </Link>
    </div>
  );
  const features = [
    { shot: "import", title: h("steps.import.title"), text: h("steps.import.text"), alt: h("steps.import.label") },
    { shot: "logbook", title: h("demo.title"), text: h("demo.text"), alt: h("showcase.logbook.tab") },
    { shot: "licenses", title: h("steps.licences.title"), text: h("steps.licences.text"), alt: h("steps.licences.label") },
    { shot: "map", title: h("steps.map.title"), text: h("steps.map.text"), alt: h("steps.map.label") },
  ];
  return (
    <div data-theme="dark" className="overflow-hidden bg-[#050d1a] text-white">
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
      <section className="relative bg-[radial-gradient(60%_80%_at_78%_35%,rgba(34,197,94,.16),transparent_70%),radial-gradient(70%_90%_at_10%_0%,rgba(46,94,140,.35),transparent_70%)]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-6 pt-10 sm:px-6 lg:min-h-[min(680px,calc(100svh-4rem))] lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-10">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#22c55e]">{t("eyebrow")}</p>
            <h1 className="mt-3 text-balance text-4xl font-bold leading-[1.1] sm:text-5xl">{t("title")}</h1>
            <p className="mt-4 max-w-xl text-pretty text-[17px] leading-relaxed text-white/85">{t("lead")}</p>
            <IosAppCta className="mt-6" />
            <div className="mt-7">{cta}</div>
            <p className="mt-4 text-sm text-white/70">{fill(t("note"))}</p>
            <StoreBadges className="mt-6 hidden lg:flex [&_.store-soon]:!text-white/70" />
            {/* on a phone the app rises under the text */}
            <div className="mx-auto mt-8 h-[300px] w-[240px] overflow-hidden pt-4 sm:h-[380px] sm:w-[290px] lg:hidden">
              <PhoneCycle />
            </div>
          </div>
          <HeroScreens />
        </div>
      </section>

      <section className="border-y border-white/10 bg-white/[0.03]">
        <ul className="mx-auto grid max-w-6xl gap-x-10 gap-y-4 px-5 py-8 sm:grid-cols-2 sm:px-6">
          {(t.raw("points") as string[]).map((p) => (
            <li key={p} className="flex gap-3 text-[16px] leading-snug text-white/90">
              <Check size={20} className="mt-0.5 shrink-0 text-[#22c55e]" aria-hidden />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </section>

      {features.map((f, i) => (
        <section key={f.shot} className={`mx-auto grid max-w-6xl items-center gap-8 px-5 py-10 sm:px-6 lg:gap-14 lg:py-14 ${i % 2 ? "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" : "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"}`}>
          <div className={i % 2 ? "lg:order-2" : ""}>
            <h2 className="text-balance text-3xl font-bold leading-tight sm:text-4xl">{f.title}</h2>
            <p className="mt-4 text-pretty text-[17px] leading-relaxed text-white/80">{f.text}</p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0b1626] shadow-[0_40px_90px_-30px_rgba(0,0,0,.8)]">
            <Shot name={f.shot} alt={f.alt} className="h-auto w-full" />
          </div>
        </section>
      ))}

      {/* the reviews of the home page, shown at once: there is no scroll reveal here */}
      <div className="[&_.sky-rv]:!transform-none [&_.sky-rv]:!opacity-100">
        <SkyTestimonials />
      </div>
      <div className="bg-bg text-text">
        <Pricing />
      </div>
      {locale === "en" && (
        <section className="mx-auto max-w-3xl px-5 pt-14 sm:px-6">
          <h2 className="text-balance text-3xl font-bold sm:text-4xl">Questions pilots ask before choosing a logbook app</h2>
          <div className="mt-8 space-y-7">
            {PILOT_LOGBOOK.faq.map((i) => (
              <div key={i.q}>
                <h3 className="text-lg font-semibold">{i.q}</h3>
                <p className="mt-1.5 leading-relaxed text-white/80">{i.a}</p>
              </div>
            ))}
          </div>
          <h2 className="mt-12 text-2xl font-bold">Compare, import, check</h2>
          <ul className="mt-4 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
            {PILOT_LOGBOOK.links.map((l) => (
              <li key={l.label}>
                <Link href={l.href} className="text-white/85 underline underline-offset-4 hover:text-white">{l.label}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mx-auto flex max-w-3xl flex-col items-center px-5 py-16 text-center sm:px-6">
        <h2 className="text-balance text-3xl font-bold sm:text-4xl">{t("title")}</h2>
        <div className="mt-7 flex justify-center">{cta}</div>
        <p className="mt-4 text-sm text-white/70">{fill(t("note"))}</p>
        <p className="mt-8 text-sm text-white/70">
          <Link href="/" className="underline underline-offset-4 hover:text-white">{t("more")}</Link>
        </p>
      </section>
    </div>
  );
}
