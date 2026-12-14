import type { Locale } from "@/lib/seo";
import { getTranslations } from "next-intl/server";
import { LEGAL, LEGAL_UPDATED } from "@/content/legal";
import { Link } from "@/i18n/navigation";
import { PageLd } from "@/components/marketing/PageLd";

const ROUTE = { notice: "/legal/mentions-legales", privacy: "/legal/confidentialite", terms: "/legal/cgu", cookies: "/legal/cookies" } as const;

export async function LegalPage({ locale, doc }: { locale: Locale; doc: keyof (typeof LEGAL)["fr"] }) {
  const t = await getTranslations("legal");
  const d = LEGAL[locale][doc];
  const r = await getTranslations("legal.related");
  // the other documents a reader of this one usually needs next, with anchors that say what each page holds
  const related = [
    { href: "/vos-donnees" as const, label: r("yourData") },
    ...(Object.keys(ROUTE) as (keyof typeof ROUTE)[]).filter((k) => k !== doc).map((k) => ({ href: ROUTE[k], label: r(k) })),
    { href: "/contact" as const, label: r("contact") },
  ];
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <PageLd route={ROUTE[doc]} locale={locale} />
      <h1 className="text-4xl font-bold tracking-tight">{d.title}</h1>
      <p className="mt-2 text-sm text-muted">
        {t("updated")} : {LEGAL_UPDATED}
      </p>
      <div className="mt-10 space-y-8">
        {d.sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-xl font-bold">{s.h}</h2>
            <div className="mt-2 space-y-2 leading-relaxed text-text/90">
              {s.p.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
      <nav className="mt-14 border-t border-border pt-8" aria-label={r("title")}>
        <h2 className="text-lg font-bold">{r("title")}</h2>
        <ul className="mt-3 space-y-1">
          {related.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-2">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}
