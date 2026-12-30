import type { Locale } from "@/lib/seo";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { IMPORT_INDEX, IMPORT_PAGES, IMPORT_STEPS } from "@/content/imports";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/marketing/sections";
import { absolute, breadcrumbLd, faqLd, organizationLd, pageMeta, webPageLd } from "@/lib/seo";

export function generateStaticParams() {
  return IMPORT_PAGES.map((p) => ({ slug: p.slug }));
}

const UI = {
  en: { title: (app: string) => `${app} logbook import`, faq: "Questions", vs: (app: string) => `Geardown vs ${app}` },
  fr: { title: (app: string) => `Importer un carnet ${app}`, faq: "Questions fréquentes", vs: (app: string) => `Geardown ou ${app}` },
  es: { title: (app: string) => `Importar un libro de ${app}`, faq: "Preguntas frecuentes", vs: (app: string) => `Geardown o ${app}` },
  de: { title: (app: string) => `${app}-Flugbuch importieren`, faq: "Häufige Fragen", vs: (app: string) => `Geardown oder ${app}` },
};

const body = (slug: string, locale: string) => {
  const p = IMPORT_PAGES.find((x) => x.slug === slug);
  return p ? { p, c: p[locale as Locale] } : null;
};

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const b = body(slug, locale);
  if (!b) return {};
  return pageMeta(locale, { pathname: "/importer/[slug]", params: { slug } }, { title: UI[locale].title(b.p.app), description: b.c.description });
}

export default async function ImportPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const b = body(slug, locale);
  if (!b) notFound();
  const { p, c } = b;
  const ui = UI[locale];
  const s = IMPORT_STEPS[locale];
  const index = IMPORT_INDEX[locale];
  const href = { pathname: "/importer/[slug]" as const, params: { slug } };
  return (
    <>
      <JsonLd
        nodes={[
          organizationLd(),
          webPageLd(locale, href, `${c.title} · Geardown`, c.description),
          {
            "@type": "HowTo",
            name: c.title,
            description: c.description,
            step: s.steps.map((t, i) => ({ "@type": "HowToStep", position: i + 1, text: t })),
          },
          faqLd(c.faq),
          breadcrumbLd([
            { name: "Geardown", url: absolute("/", locale) },
            { name: index.title, url: absolute("/importer", locale) },
            { name: p.app, url: absolute(href, locale) },
          ]),
        ]}
      />
      <PageHeader title={c.title} subtitle={c.intro} />
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight">{s.title}</h2>
        <ol className="mt-6 list-decimal space-y-3 pl-6 leading-relaxed">
          {s.steps.map((t) => (
            <li key={t.slice(0, 24)}>{t}</li>
          ))}
        </ol>

        <h2 className="mt-14 text-2xl font-bold tracking-tight">{s.fileTitle}</h2>
        {c.file.map((t) => (
          <p key={t.slice(0, 24)} className="mt-4 leading-relaxed">{t}</p>
        ))}

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/inscription" className="btn btn-primary">{s.cta}</Link>
          {p.vs && (
            <Link href={{ pathname: "/vs/[slug]", params: { slug: p.vs } }} className="btn btn-secondary">
              {`${s.vs}${locale === "fr" ? " " : ""}: ${ui.vs(p.app)}`}
            </Link>
          )}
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

        <h2 className="mt-14 text-xl font-bold tracking-tight">{s.others}</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {IMPORT_PAGES.filter((x) => x.slug !== slug).map((x) => (
            <li key={x.slug}>
              <Link href={{ pathname: "/importer/[slug]", params: { slug: x.slug } }} className="btn btn-secondary">{x.app}</Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
