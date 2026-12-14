import { PageLd } from "@/components/marketing/PageLd";
import { seoMeta } from "@/content/seo-meta";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/marketing/sections";
import { ContactForm } from "./ContactForm";
import { Link } from "@/i18n/navigation";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const m = seoMeta("/contact", locale);
  return pageMeta(locale, "/contact", { title: m.title, description: m.description });
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  return (
    <>
      <PageLd route="/contact" locale={locale} />
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <section className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        {(t.raw("intro") as string[]).map((p) => (
          <p key={p} className="mb-4 leading-relaxed">{p}</p>
        ))}
        <div className="mt-8">
          <ContactForm />
        </div>
        <nav className="mt-12 border-t border-border pt-8" aria-label={t("related")}>
          <h2 className="text-lg font-bold">{t("related")}</h2>
          <ul className="mt-3 space-y-1">
            {([["/tarifs", "pricing"], ["/vos-donnees", "yourData"], ["/fonctionnalites", "features"], ["/a-propos", "about"]] as const).map(([href, k]) => (
              <li key={href}>
                <Link href={href} className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-2">{t(`links.${k}`)}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>
    </>
  );
}
