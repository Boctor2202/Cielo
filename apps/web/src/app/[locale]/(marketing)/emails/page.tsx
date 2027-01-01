import { getTranslations, setRequestLocale } from "next-intl/server";
import { MailCheck, MailX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { pageMeta, type Locale } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "emails" });
  return pageMeta(locale, "/emails", { title: t("title"), description: t("offBody"), noindex: true });
}

/**
 * Where the unsubscribe link of our e-mails lands: ?status=off, invalid for a broken link, or ask for the document
 * alerts (&k=documents), which are only stopped with the button.
 */
export default async function Page({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ status?: string; k?: string; u?: string; t?: string }> }) {
  const { locale } = await params;
  const { status, k, u, t: token } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("emails");
  const documents = k === "documents";
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (status === "ask" && u && token && base)
    return (
      <article className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
        <MailX size={40} className="mx-auto text-accent" aria-hidden />
        <h1 className="mt-5 text-3xl font-bold tracking-tight">{t("askTitle")}</h1>
        <p className="mt-4 text-lg text-muted">{t("askBody")}</p>
        <a href={`${base}/functions/v1/email-unsubscribe?${new URLSearchParams({ u, t: token, l: locale, k: "documents", ok: "1" })}`} rel="nofollow" className="btn btn-primary mt-8">{t("askButton")}</a>
      </article>
    );
  const off = status === "off";
  const Icon = off ? MailCheck : MailX;
  return (
    <article className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
      <Icon size={40} className="mx-auto text-accent" aria-hidden />
      <h1 className="mt-5 text-3xl font-bold tracking-tight">{off ? t(documents ? "docsOff" : "off") : t("invalid")}</h1>
      <p className="mt-4 text-lg text-muted">{off ? t(documents ? "docsOffBody" : "offBody") : t("invalidBody")}</p>
      <Link href="/app/parametres" className="btn btn-secondary mt-8">{t("settingsLink")}</Link>
    </article>
  );
}
