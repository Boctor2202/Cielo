import { notFound } from "next/navigation";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { JsonLd } from "@/components/JsonLd";
import { CtaBand, FeatureIndex, FeatureMedia } from "@/components/marketing/sections";
import { FEATURE_ICONS, FEATURE_KEYS, FEATURE_SLUGS, featureBySlug } from "@/content/features";
import { absolute, breadcrumbLd, organizationLd, pageMeta, webPageLd } from "@/lib/seo";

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
  return pageMeta(locale, { pathname: "/fonctionnalites/[slug]", params: { slug } }, { title: t(`items.${k}.title`), description: summary(t(`items.${k}.text`)) });
}

export default async function FeaturePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const k = featureBySlug(slug);
  if (!k) notFound();
  const t = await getTranslations("features");
  const n = await getTranslations("nav");
  const m = (await getMessages()) as unknown as { features: { items: Record<string, { points?: string[] }> } };
  const points = m.features.items[k]?.points ?? [];
  const Icon = FEATURE_ICONS[k];
  const href = { pathname: "/fonctionnalites/[slug]" as const, params: { slug } };
  const title = t(`items.${k}.title`);
  return (
    <>
      <JsonLd
        nodes={[
          organizationLd(),
          webPageLd(locale, href, `${title} · Geardown`, summary(t(`items.${k}.text`))),
          breadcrumbLd([
            { name: "Geardown", url: absolute("/", locale) },
            { name: n("features"), url: absolute("/fonctionnalites", locale) },
            { name: title, url: absolute(href, locale) },
          ]),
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
