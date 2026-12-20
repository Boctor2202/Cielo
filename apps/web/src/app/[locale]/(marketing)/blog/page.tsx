import { PageLd } from "@/components/marketing/PageLd";
import { seoMeta } from "@/content/seo-meta";
import { pick, intlTag } from "@cielo/core";
import type { Locale } from "@/lib/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/components/marketing/sections";
import { POSTS } from "@/content/blog";
import { VS_PAGES } from "@/content/vs";
import { IMPORT_PAGES } from "@/content/imports";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = seoMeta("/blog", locale);
  return pageMeta(locale, "/blog", { title: m.title, description: m.description });
}

export default async function BlogPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("blog");
  const df = new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "long" });
  return (
    <>
      <PageLd route="/blog" locale={locale} />
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-2">
        {POSTS.map((p) => (
          <Link key={p.slug} href={{ pathname: "/blog/[slug]", params: { slug: p.slug } }} className="card group p-6 transition-colors hover:border-accent">
            <p className="text-xs text-muted">
              {df.format(new Date(p.date))} · {p.readingMin} min
            </p>
            <h2 className="mt-2 text-xl font-bold tracking-tight group-hover:text-accent">{pick(p, locale).title}</h2>
            <p className="mt-2 text-muted">{pick(p, locale).excerpt}</p>
            <span className="mt-4 inline-block text-sm font-semibold text-accent">{t("read")} →</span>
          </Link>
        ))}
      </section>
      {/* the comparison pages, also linked from the footer */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <h2 className="text-xl font-bold tracking-tight">{t("compare")}</h2>
        <ul className="mt-4 flex flex-wrap gap-3">
          {VS_PAGES.map((v) => (
            <li key={v.slug}>
              <Link href={{ pathname: "/vs/[slug]", params: { slug: v.slug } }} className="btn btn-secondary">
                {locale === "fr" ? v.fr.title : v.en.title}
              </Link>
            </li>
          ))}
          {IMPORT_PAGES.map((v) => (
            <li key={v.slug}>
              <Link href={{ pathname: "/importer/[slug]", params: { slug: v.slug } }} className="btn btn-secondary">
                {locale === "fr" ? `Importer depuis ${v.app}` : `Import from ${v.app}`}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
