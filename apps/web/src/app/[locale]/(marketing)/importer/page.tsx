import type { Locale } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { IMPORT_INDEX, IMPORT_PAGES } from "@/content/imports";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/marketing/sections";
import { absolute, breadcrumbLd, organizationLd, pageMeta, webPageLd } from "@/lib/seo";

const text = (locale: Locale) => IMPORT_INDEX[locale];

const UI = {
  en: { cta: "Try it free for 30 days", paper: "From paper to electronic" },
  fr: { cta: "Essayer 30 jours gratuitement", paper: "Passer du papier à l'électronique" },
  es: { cta: "Pruébelo 30 días gratis", paper: "Del papel al libro electrónico" },
  de: { cta: "30 Tage kostenlos testen", paper: "Vom Papier zum elektronischen Flugbuch" },
};

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const c = text(locale);
  return pageMeta(locale, "/importer", { title: c.title, description: c.description });
}

export default async function ImportIndex({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const c = text(locale);
  const ui = UI[locale];
  return (
    <>
      <JsonLd
        nodes={[
          organizationLd(),
          webPageLd(locale, "/importer", `${c.title} · Geardown`, c.description),
          breadcrumbLd([
            { name: "Geardown", url: absolute("/", locale) },
            { name: c.title, url: absolute("/importer", locale) },
          ]),
        ]}
      />
      <PageHeader title={c.title} subtitle={c.intro} />
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {IMPORT_PAGES.map((p) => (
            <li key={p.slug}>
              <Link href={{ pathname: "/importer/[slug]", params: { slug: p.slug } }} className="block rounded-xl border border-border p-4 font-semibold hover:border-accent hover:text-accent">
                {p.app} →
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-10 leading-relaxed text-muted">{c.other}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/inscription" className="btn btn-primary">{ui.cta}</Link>
          <Link href={{ pathname: "/blog/[slug]", params: { slug: "paper-to-electronic-logbook" } }} className="btn btn-secondary">
            {ui.paper}
          </Link>
        </div>
      </section>
    </>
  );
}
