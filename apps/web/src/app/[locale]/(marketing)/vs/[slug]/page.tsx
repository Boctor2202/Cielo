import type { Locale } from "@/lib/seo";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { VS_PAGES } from "@/content/vs";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/marketing/sections";
import { absolute, breadcrumbLd, faqLd, organizationLd, pageMeta, webPageLd } from "@/lib/seo";

export function generateStaticParams() {
  return VS_PAGES.map((p) => ({ slug: p.slug }));
}

const UI = {
  en: { cta: "Try it free for 30 days", pricing: "See pricing", faq: "Questions" },
  fr: { cta: "Essayer 30 jours gratuitement", pricing: "Voir les tarifs", faq: "Questions fréquentes" },
  es: { cta: "Pruébelo 30 días gratis", pricing: "Ver las tarifas", faq: "Preguntas frecuentes" },
  de: { cta: "30 Tage kostenlos testen", pricing: "Preise ansehen", faq: "Häufige Fragen" },
};

const body = (slug: string, locale: string) => {
  const p = VS_PAGES.find((x) => x.slug === slug);
  return p ? { p, c: p[locale as Locale] } : null;
};

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const b = body(slug, locale);
  if (!b) return {};
  return pageMeta(locale, { pathname: "/vs/[slug]", params: { slug } }, { title: b.c.title, description: b.c.description });
}

export default async function VsPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const b = body(slug, locale);
  if (!b) notFound();
  const { p, c } = b;
  const ui = UI[locale];
  return (
    <>
      <JsonLd
        nodes={[
          organizationLd(),
          webPageLd(locale, { pathname: "/vs/[slug]", params: { slug } }, `${c.title} · Geardown`, c.description),
          faqLd(c.faq),
          breadcrumbLd([
            { name: "Geardown", url: absolute("/", locale) },
            { name: c.title, url: absolute({ pathname: "/vs/[slug]", params: { slug } }, locale) },
          ]),
        ]}
      />
      <PageHeader title={c.title} subtitle={c.intro} />
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-surface">
              <tr>
                <th className="px-4 py-3 text-left font-semibold" />
                <th className="px-4 py-3 text-left font-semibold text-accent">Geardown</th>
                <th className="px-4 py-3 text-left font-semibold">{p.competitor}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {c.rows.map((r) => (
                <tr key={r.topic} className="align-top">
                  <th scope="row" className="px-4 py-3 text-left font-semibold">{r.topic}</th>
                  <td className="px-4 py-3">{r.geardown}</td>
                  <td className="px-4 py-3 text-muted">{r.them}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">{c.note}</p>

        <h2 className="mt-14 text-2xl font-bold tracking-tight">{c.switchTitle}</h2>
        {c.switchText.map((t) => (
          <p key={t.slice(0, 24)} className="mt-4 leading-relaxed">{t}</p>
        ))}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/inscription" className="btn btn-primary">{ui.cta}</Link>
          <Link href="/tarifs" className="btn btn-secondary">{ui.pricing}</Link>
        </div>

        <h2 className="mt-14 text-2xl font-bold tracking-tight">{ui.faq}</h2>
        <div className="mt-6 divide-y divide-border rounded-xl border border-border">
          {c.faq.map((i) => (
            <div key={i.q} className="px-5 py-4">
              <h3 className="font-semibold">{i.q}</h3>
              <p className="mt-2 leading-relaxed text-muted">{i.a}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
