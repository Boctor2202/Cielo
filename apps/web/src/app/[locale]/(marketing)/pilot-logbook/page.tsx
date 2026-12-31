import { ArrowRight } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { absolute, breadcrumbLd, faqLd, organizationLd, pageMeta, softwareLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { PILOT_LOGBOOK } from "@/content/pilot-logbook";
import { SITE } from "@/config/site";
import { Pricing } from "@/components/marketing/Pricing";
import { StoreBadges } from "@/components/marketing/sections";
import { MacBook, Phone } from "@/components/marketing/home3/devices";
import { font } from "@/components/marketing/home3/font";
import { Reviews, TrustBadge } from "@/components/marketing/home3/Reviews";
import { LogoMark, Logo } from "@/components/Logo";
import "@/components/marketing/home3/home.css";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "lp" });
  // in English it is also the page for "pilot logbook app" in search results; in the other languages the home page
  // already holds those words, so this one stays out of the index and only receives the ads
  if (locale === "en") return pageMeta(locale, "/pilot-logbook", { title: PILOT_LOGBOOK.title, description: PILOT_LOGBOOK.description, locales: ["en"] });
  return pageMeta(locale, "/pilot-logbook", { title: t("metaTitle"), description: t("lead"), noindex: true, locales: ["en"] });
}

/**
 * The landing page of the "pilot logbook" ads (Google Ads, Apple-side links): the home page's look, with the words of
 * the search and a shorter path: the promise, the import of the old logbook, the reviews, the prices, then the other
 * screens.
 */
export default async function PilotLogbookLanding({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("lp");
  const h = await getTranslations("home2");
  const home = await getTranslations("home3");
  const end = await getTranslations("cta");
  const price = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(SITE.pricing.basic.yearly);
  const days = String(SITE.pricing.trialDays);
  const lang = locale === "fr" ? "fr" : "en";
  const points = t.raw("points") as string[];
  const cta = (label: string) => (
    <Link href="/inscription" className="h3-cta h3-light">
      {label.replace("%TRIAL%", days)} <ArrowRight size={18} aria-hidden />
    </Link>
  );
  const title = (heading: string, text: string) => (
    <div className="h3-rv h3-title">
      <h2>{heading}</h2>
      <p>{text}</p>
    </div>
  );
  const list = (items: string[]) => <ul className="h3-points">{items.map((p) => <li key={p} className="h3-rv">{p}</li>)}</ul>;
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
      <div data-theme="dark" className={`h3 ${font.className}`}>
        <section className="h3-hero">
          <div className="h3-wrap">
            <TrustBadge />
            {/* the search words lead the page's main heading */}
            <h1>
              <span className="h3-in h3-kicker">{t("eyebrow")}</span>
              <span className="h3-in h3-d2 h3-h1 h3-long">{t("title")}</span>
            </h1>
            <p className="h3-in h3-d3 h3-lead">{t("lead")}</p>
            <div className="h3-in h3-d4 h3-actions">
              {cta(t("cta"))}
              <StoreBadges soon={false} />
            </div>
            <p className="h3-in h3-d4 h3-note">{t("note").replace("%PRICE%", price).replace("%TRIAL%", days)}</p>
          </div>
          <div className="h3-stagephone">
            <Phone src="/home/dashboard.webp" alt={home("altDashboard")} priority />
          </div>
        </section>

        <section className="h3-section h3-wrap">
          {title(h("steps.import.title"), h("steps.import.text"))}
          <div className="h3-rv h3-solo">
            <Phone src="/home/import.webp" alt={h("steps.import.label")} />
          </div>
          {list(points.slice(0, 2))}
        </section>

        <Reviews />

        <section className="h3-section h3-wrap">
          <div id="pricing" className="h3-panel">
            <Pricing />
          </div>
        </section>

        <section className="h3-section h3-wrap">
          {title(h("demo.title"), h("demo.text"))}
          <div className="h3-rv h3-solo">
            <Phone src="/home/logbook.webp" alt={h("showcase.logbook.tab")} />
          </div>
          {list(points.slice(2))}
        </section>

        {([["licences", "licenses"], ["map", "map"]] as const).map(([step, shot]) => (
          <section key={step} className="h3-section h3-wrap">
            {title(h(`steps.${step}.title`), h(`steps.${step}.text`))}
            <div className="h3-rv h3-big">
              <MacBook src={`/screens/${lang}/dark/${shot}.webp`} alt={h(`steps.${step}.label`)} />
            </div>
          </section>
        ))}

        {locale === "en" && (
          <>
            <section className="h3-section h3-wrap">
              <div className="h3-rv h3-title"><h2>Questions pilots ask before choosing a logbook app</h2></div>
              <div className="h3-faq">
                {PILOT_LOGBOOK.faq.map((i) => (
                  <div key={i.q}>
                    <h3>{i.q}</h3>
                    <p>{i.a}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="h3-section h3-wrap">
              <div className="h3-rv h3-title"><h2>Compare, import, check</h2></div>
              <ul className="h3-links">
                {PILOT_LOGBOOK.links.map((l) => (
                  <li key={l.label}><Link href={l.href}>{l.label}</Link></li>
                ))}
              </ul>
            </section>
          </>
        )}

        <section className="h3-section h3-wrap h3-last">
          <div className="h3-rv h3-final">
            <div className="h3-brand"><LogoMark size={64} /><Logo /></div>
            <h2>{end("title")}</h2>
            <p>{end("text")}</p>
            <div className="h3-actions">
              {cta(end("button"))}
              <StoreBadges soon={false} />
            </div>
          </div>
        </section>
        <p className="h3-after">
          <Link href={{ pathname: "/connexion", query: { demo: "1" } }}>{t("ctaDemo")}</Link>
          <Link href="/">{t("more")}</Link>
        </p>
      </div>
    </>
  );
}
