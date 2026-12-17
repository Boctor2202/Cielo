import { getTranslations, setRequestLocale } from "next-intl/server";
import { MailCheck, MailX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { pageMeta, type Locale } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "emails" });
  return pageMeta(locale, "/emails", { title: t("title"), description: t("offBody"), noindex: true });
}

/** Where the unsubscribe link of the getting-started e-mails lands (?status=off, or invalid for a broken link). */
export default async function Page({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  const { status } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("emails");
  const off = status !== "invalid";
  const Icon = off ? MailCheck : MailX;
  return (
    <article className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
      <Icon size={40} className="mx-auto text-accent" aria-hidden />
      <h1 className="mt-5 text-3xl font-bold tracking-tight">{off ? t("off") : t("invalid")}</h1>
      <p className="mt-4 text-lg text-muted">{off ? t("offBody") : t("invalidBody")}</p>
      <Link href="/app/parametres" className="btn btn-secondary mt-8">{t("settingsLink")}</Link>
    </article>
  );
}
