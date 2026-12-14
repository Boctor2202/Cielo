import { pick, intlTag } from "@cielo/core";
import type { Locale } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { POSTS } from "@/content/blog";
import type { StaticPathname } from "@/i18n/routing";
import { JsonLd } from "@/components/JsonLd";
import { absolute, authorLd, breadcrumbLd, ogImage, organizationLd, pageMeta, seoTitle } from "@/lib/seo";

/** Articles are written in English and French; the Spanish and German URLs show the English text, so they stay out of the index and out of hreflang (else Google sees duplicates of /en). */
const WRITTEN = ["en", "fr"] as const;
const writtenIn = (locale: string) => ({ locales: WRITTEN, noindex: !(WRITTEN as readonly string[]).includes(locale) });

export function generateStaticParams() {
  return POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const p = POSTS.find((x) => x.slug === slug);
  if (!p) return {};
  const c = pick(p, locale);
  const meta = pageMeta(locale, { pathname: "/blog/[slug]", params: { slug } }, { title: seoTitle(c.seoTitle ?? c.title, `blog/${slug}`), description: c.description ?? c.excerpt, type: "article", ...writtenIn(locale) });
  return { ...meta, openGraph: { ...meta.openGraph, type: "article", publishedTime: p.date, modifiedTime: p.updated ?? p.date } };
}

export default async function PostPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("blog");
  const post = POSTS.find((x) => x.slug === slug);
  if (!post) notFound();
  const c = pick(post, locale);
  const url = absolute({ pathname: "/blog/[slug]", params: { slug } }, locale);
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
          para.startsWith("## ") ? (
            <h2 key={i} className="pt-4 text-2xl font-bold tracking-tight">
              {para.slice(3)}
            </h2>
          ) : para.startsWith("- ") ? (
            <p key={i} className="border-l-2 border-border pl-4 text-[15px] text-muted">
              <Linked text={para.slice(2)} />
            </p>
          ) : (
            <p key={i}>
              <Linked text={para} />
            </p>
          ),
        )}
      </div>
    </article>
  );
}

/** A paragraph with its links: "[label](https://…)" goes to the official text, "[label](/blog/…)" to another page of the site. */
function Linked({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\((?:https:\/\/|\/)[^)\s]*\))/g);
  return (
    <>
      {parts.map((p, i) => {
        const inner = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(p);
        if (inner) {
          const [, label, path] = inner;
          const blog = /^\/blog\/([\w-]+)$/.exec(path);
          const href = blog ? { pathname: "/blog/[slug]" as const, params: { slug: blog[1] } } : (path as StaticPathname);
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
