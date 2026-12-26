import { FEATURE_TITLES } from "@/content/feature-meta";
import type { Locale } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { JsonLd } from "@/components/JsonLd";
import { CtaBand, FeatureIndex, FeatureMedia } from "@/components/marketing/sections";
import { FEATURE_ICONS, FEATURE_KEYS, FEATURE_PLAN, FEATURE_SLUGS, featureBySlug } from "@/content/features";
import { absolute, breadcrumbLd, faqLd, organizationLd, pageMeta, webPageLd } from "@/lib/seo";

export function generateStaticParams() {
  return FEATURE_KEYS.map((k) => ({ slug: FEATURE_SLUGS[k] }));
}

/** the description for search results: the feature's text, cut at a sentence within 160 characters */
function summary(text: string) {
  if (text.length <= 160) return text;
  const cut = text.slice(0, 160);
  const end = cut.lastIndexOf(". ");
  return end > 90 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const k = featureBySlug(slug);
  if (!k) return {};
  const t = await getTranslations({ locale, namespace: "features" });
  return pageMeta(locale, { pathname: "/fonctionnalites/[slug]", params: { slug } }, { title: FEATURE_TITLES[k][locale as Locale], description: summary(t(`items.${k}.text`)) });
}

export default async function FeaturePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const k = featureBySlug(slug);
  if (!k) notFound();
  const t = await getTranslations("features");
  const n = await getTranslations("nav");
  type Detail = { sections: { h: string; p: string }[]; faq: { q: string; a: string }[] };
  const m = (await getMessages()) as unknown as { features: { items: Record<string, { points?: string[]; detail?: Detail }> } };
  const points = m.features.items[k]?.points ?? [];
  const detail = m.features.items[k]?.detail;
  const plan = FEATURE_PLAN[k];
  const Icon = FEATURE_ICONS[k];
  const href = { pathname: "/fonctionnalites/[slug]" as const, params: { slug } };
  const title = t(`items.${k}.title`);
  return (
    <>
      <JsonLd
        nodes={[
          organizationLd(),
          webPageLd(locale, href, `${FEATURE_TITLES[k][locale as Locale]} · Geardown`, summary(t(`items.${k}.text`))),
          breadcrumbLd([
            { name: "Geardown", url: absolute("/", locale) },
            { name: n("features"), url: absolute("/fonctionnalites", locale) },
            { name: title, url: absolute(href, locale) },
          ]),
          ...(detail?.faq.length ? [faqLd(detail.faq)] : []),
        ]}
      />
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 lg:pb-24">
        <Link href="/fonctionnalites" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-text">
          <ArrowLeft size={15} aria-hidden /> {t("all")}
        </Link>
        <div className="mt-6 grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              <Icon size={16} aria-hidden /> {t("kicker")}
            </p>
            {plan && (
              <p className="mt-3 inline-flex rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                {t(plan === "max" ? "planMax" : "planBasic")}
              </p>
            )}
            <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
            <p className="mt-5 text-lg leading-relaxed text-muted">{t(`items.${k}.text`)}</p>
            {points.length > 0 && (
              <ul className="mt-7 grid gap-3">
                {points.map((p) => (
                  <li key={p} className="flex items-start gap-2.5 text-[16px]">
                    <ShieldCheck size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/inscription" className="btn btn-primary min-h-12 !px-6 text-base">{t("try")}</Link>
              <Link href="/tarifs" className="btn btn-secondary min-h-12">{n("pricing")}</Link>
            </div>
          </div>
          <FeatureMedia k={k} />
        </div>
      </section>
      {detail && (
        <section className="border-y border-border bg-surface/40">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("howTitle")}</h2>
            <ol className={`mt-10 grid gap-10 md:gap-8 ${detail.sections.length === 4 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
              {detail.sections.map((s, i) => (
                <li key={s.h}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/15 text-sm font-bold text-accent" aria-hidden>{i + 1}</span>
                  <h3 className="mt-4 text-lg font-bold tracking-tight">{s.h}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{s.p}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
      {detail && detail.faq.length > 0 && (
        <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:py-20">
          <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">{t("faqTitle")}</h2>
          <div className="mt-8 divide-y divide-border rounded-xl border border-border">
            {detail.faq.map((f) => (
              <div key={f.q} className="px-5 py-4">
                <h3 className="text-[17px] font-semibold">{f.q}</h3>
                <p className="mt-2 leading-relaxed text-muted">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("others")}</h2>
        <div className="mt-8">
          <FeatureIndex exclude={k} />
        </div>
      </section>
      <CtaBand />
    </>
  );
}
