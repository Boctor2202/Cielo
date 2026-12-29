import { pick, intlTag } from "@cielo/core";
import type { Locale } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { POSTS } from "@/content/blog";
import { slugIn, slugKey } from "@/content/blog-slugs";
import type { StaticPathname } from "@/i18n/routing";
import { FEATURE_SLUGS, type FeatureKey } from "@/content/features";
import { FEATURE_TITLES } from "@/content/feature-meta";
import { TRIAL_DAYS } from "@/i18n/trial";
import { JsonLd } from "@/components/JsonLd";
import { absolute, authorLd, breadcrumbLd, ogImage, organizationLd, pageMeta, postHref, seoTitle } from "@/lib/seo";

/** Articles are written in English and French; the Spanish and German URLs show the English text, so they stay out of the index and out of hreflang (else Google sees duplicates of /en). */
const WRITTEN = ["en", "fr"] as const;
const writtenIn = (locale: string) => ({ locales: WRITTEN, noindex: !(WRITTEN as readonly string[]).includes(locale) });

/** The feature each article is about, linked at its end (the logbook itself by default). */
const FEATURE_OF: Record<string, FeatureKey> = {
  "oro-ftl-limites-temps-de-vol": "ftl",
  "easa-medical-validity-45-days": "licenses",
  "endossements-faa-ac-61-65": "faa",
  "cinq-erreurs-carnet-de-vol": "audit",
  "paper-to-electronic-logbook": "import",
  "experience-recente-fcl-060": "stats",
  "cross-country-time-faa-easa": "stats",
};

export function generateStaticParams({ params }: { params: { locale: string } }) {
  return POSTS.map((p) => ({ slug: slugIn(p.slug, params.locale) }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug: address } = await params;
  const slug = slugKey(address);
  const p = POSTS.find((x) => x.slug === slug);
  if (!p) return {};
  const c = pick(p, locale);
  const meta = pageMeta(locale, postHref(slug), { title: seoTitle(c.seoTitle ?? c.title, `blog/${slug}`), description: c.description ?? c.excerpt, type: "article", ...writtenIn(locale) });
  return { ...meta, openGraph: { ...meta.openGraph, type: "article", publishedTime: p.date, modifiedTime: p.updated ?? p.date } };
}

export default async function PostPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug: address } = await params;
  const slug = slugKey(address);
  setRequestLocale(locale);
  const t = await getTranslations("blog");
  const post = POSTS.find((x) => x.slug === slug);
  if (!post) notFound();
  const c = pick(post, locale);
  const url = absolute(postHref(slug), locale);
  const feature = FEATURE_OF[slug] ?? "logbook";
  // the three articles after this one, around the list: every article is linked from three others
  const at = POSTS.indexOf(post);
  const related = [1, 2, 3].map((i) => POSTS[(at + i) % POSTS.length]);
  const df = new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "long" });
  return (
    <article className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <JsonLd
        nodes={[
          organizationLd(),
          {
            "@type": "BlogPosting",
            headline: c.title,
            description: c.excerpt,
            datePublished: post.date,
            dateModified: post.updated ?? post.date,
            inLanguage: locale,
            mainEntityOfPage: url,
            image: ogImage(locale).url,
            author: authorLd(locale),
            publisher: { "@id": organizationLd()["@id"] },
          },
          breadcrumbLd([
            { name: "Geardown", url: absolute("/", locale) },
            { name: "Blog", url: absolute("/blog", locale) },
            { name: c.title, url },
          ]),
        ]}
      />
      <Link href="/blog" className="text-sm font-semibold text-accent">
        ← {t("back")}
      </Link>
      <p className="mt-8 text-sm text-muted">
        {df.format(new Date(post.date))} · {post.readingMin} min
      </p>
      <h1 className="mt-2 text-4xl font-bold leading-tight tracking-tight">{c.title}</h1>
      <p className="mt-4 text-lg text-muted">{c.excerpt}</p>
      <div className="mt-10 space-y-5 text-[17px] leading-relaxed">
        {c.body.map((para, i) =>
          para.startsWith("| ") ? (
            <Grid key={i} text={para} />
          ) : para.startsWith("## ") ? (
            <h2 key={i} className="pt-4 text-2xl font-bold tracking-tight">
              {para.slice(3)}
            </h2>
          ) : para.startsWith("- ") ? (
            <p key={i} className="border-l-2 border-border pl-4 text-[15px] text-muted">
              <Linked text={para.slice(2)} locale={locale} />
            </p>
          ) : (
            <p key={i}>
              <Linked text={para} locale={locale} />
            </p>
          ),
        )}
      </div>
      <aside className="mt-12 rounded-xl border border-border bg-surface p-6">
        <Link href={{ pathname: "/fonctionnalites/[slug]", params: { slug: FEATURE_SLUGS[feature] } }} className="text-lg font-semibold hover:text-accent">
          {FEATURE_TITLES[feature][locale]} →
        </Link>
        <div className="mt-4">
          <Link href="/inscription" className="btn btn-primary">{t.raw("try").replace("%TRIAL%", String(TRIAL_DAYS))}</Link>
        </div>
      </aside>
      <nav aria-labelledby="next" className="mt-12">
        <h2 id="next" className="text-xl font-bold tracking-tight">{t("next")}</h2>
        <ul className="mt-4 space-y-3">
          {related.map((p) => (
            <li key={p.slug}>
              <Link href={postHref(p.slug)(locale)} className="font-medium text-accent underline underline-offset-2">
                {pick(p, locale).title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}

/** A Markdown table: its first row is the header, its first column the name of each row. Scrolls sideways on a phone. */
function Grid({ text }: { text: string }) {
  const [head, , ...rows] = text.split("\n").map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
  return (
    <div className="overflow-x-auto rounded-xl border border-border lg:-mx-24" tabIndex={0} role="region" aria-label={head[0]}>
      <table className="w-full min-w-[720px] text-left text-sm leading-snug">
        <thead className="bg-surface">
          <tr>{head.map((c) => <th key={c} scope="col" className="px-3 py-2.5 font-semibold">{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={r[0]} className="align-top">
              {r.map((c, k) => (k ? <td key={k} className="px-3 py-2.5 text-muted">{c}</td> : <th key={k} scope="row" className="px-3 py-2.5 font-semibold">{c}</th>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A paragraph with its links: "[label](https://…)" goes to the official text, "[label](/blog/…)" to another page of the site. */
function Linked({ text, locale }: { text: string; locale: string }) {
  const parts = text.split(/(\[[^\]]+\]\((?:https:\/\/|\/)[^)\s]*\))/g);
  return (
    <>
      {parts.map((p, i) => {
        const inner = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(p);
        if (inner) {
          const [, label, path] = inner;
          const blog = /^\/blog\/([\w-]+)$/.exec(path);
          const vs = /^\/vs\/([\w-]+)$/.exec(path);
          const href = vs ? { pathname: "/vs/[slug]" as const, params: { slug: vs[1] } } : blog ? postHref(blog[1])(locale) : (path as StaticPathname);
          return (
            <Link key={i} href={href} className="font-medium text-accent underline underline-offset-2">
              {label}
            </Link>
          );
        }
        const m = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/.exec(p);
        return m ? (
          <a key={i} href={m[2]} target="_blank" rel="noopener" className="font-medium text-accent underline underline-offset-2">
            {m[1]}
          </a>
        ) : (
          <span key={i}>{p}</span>
        );
      })}
    </>
  );
}
