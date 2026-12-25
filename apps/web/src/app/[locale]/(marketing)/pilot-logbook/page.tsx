import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { pageMeta } from "@/lib/seo";
import { IosAppCta } from "@/components/marketing/IosAppCta";
import { TRIAL_DAYS } from "@/i18n/trial";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "lp" });
  // the landing page of the paid search ads: kept out of search results, so its visits and clicks (first_path) are the ads' own
  return pageMeta(locale, "/pilot-logbook", { title: t("metaTitle"), description: t("lead"), noindex: true });
}

/** The landing page of the "pilot logbook" ads (Google Ads, Apple-side links): short, the App Store first on an iPhone. */
export default async function PilotLogbookLanding({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("lp");
  const fill = (s: string) => s.replace(/%TRIAL%/g, String(TRIAL_DAYS));
  return (
    <section className="bg-[#02040b] text-white">
      <div className="mx-auto max-w-xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
        <p className="text-sm font-semibold uppercase tracking-wider text-[#22c55e]">{t("eyebrow")}</p>
        <h1 className="mt-3 text-balance text-4xl font-bold leading-tight sm:text-5xl">{t("title")}</h1>
        <p className="mt-4 text-pretty text-[17px] leading-relaxed text-white/85">{t("lead")}</p>
        <ul className="mt-6 space-y-3">
          {(t.raw("points") as string[]).map((p) => (
            <li key={p} className="flex gap-3 text-[16px] leading-snug text-white/90">
              <Check size={20} className="mt-0.5 shrink-0 text-[#22c55e]" aria-hidden />
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <IosAppCta className="mt-8" />
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/inscription" className="btn min-h-12 !bg-[#22c55e] !px-6 text-base !text-[#0a1626] hover:!bg-[#86efac]">
            {fill(t("ctaWeb"))} <ArrowRight size={18} aria-hidden />
          </Link>
          <Link href={{ pathname: "/connexion", query: { demo: "1" } }} className="btn min-h-12 border border-white/25 !px-6 text-base text-white hover:border-white/60 hover:bg-white/10">
            {t("ctaDemo")}
          </Link>
        </div>
        <p className="mt-4 text-sm text-white/65">{fill(t("note"))}</p>
        <p className="mt-10 text-sm text-white/65">
          <Link href="/" className="underline underline-offset-4 hover:text-white">{t("more")}</Link>
        </p>
      </div>
    </section>
  );
}
