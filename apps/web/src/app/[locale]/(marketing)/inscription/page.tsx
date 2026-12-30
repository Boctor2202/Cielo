import { Suspense } from "react";
/* eslint-disable @next/next/no-img-element */
import { Check } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/components/AuthCard";
import { IosAppCta } from "@/components/marketing/IosAppCta";
import { skySerif } from "@/components/marketing/sky/SkyHome";
import { SITE } from "@/config/site";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "auth" });
  return pageMeta((await params).locale, "/inscription", { title: t("signupTitle"), noindex: true });
}

/** The sign-up: the form first, on the sky of the home page; what the trial includes and a pilot's word next to it. */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("auth");
  const review = SITE.testimonials.find((q) => q.name === "Alexandra G.");
  return (
    <div className={`relative isolate -mt-16 overflow-hidden bg-[#0a1626] pt-16 text-white ${skySerif}`}>
      <div className="absolute inset-0 -z-10 bg-cover bg-center [background-image:linear-gradient(180deg,rgba(4,10,24,.45),rgba(4,10,24,.7)),image-set(url(/immersive/sky/day-1200.webp)_1x,url(/immersive/sky/day-2400.webp)_2x)]" aria-hidden />
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-8 sm:px-6 sm:py-14 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div data-theme="dark" className="text-text lg:order-2">
          <Suspense>
            <AuthCard mode="signup" />
          </Suspense>
        </div>
        <div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-xl">
          <p className="hidden text-balance text-5xl font-medium leading-[1.06] tracking-[-0.02em] [font-family:var(--sky-serif)] lg:block">{t("pitch")}</p>
          <ul className="space-y-3.5 lg:mt-8">
            {(t.raw("points") as string[]).map((p) => (
              <li key={p} className="flex gap-3 text-[16px] leading-snug text-white/90">
                <Check size={20} className="mt-0.5 shrink-0 text-[#22c55e]" aria-hidden />
                <span>{p.replace("%TRIAL%", String(SITE.pricing.trialDays))}</span>
              </li>
            ))}
          </ul>
          <IosAppCta className="mt-7" />
          {review && (
            <figure className="mt-8 border-t border-white/20 pt-6">
              <div className="text-lg leading-none text-[#FBBF24]" role="img" aria-label={`${review.rating}/5`}>★★★★★</div>
              {/* the second paragraph of the pilot's own review, word for word */}
              <blockquote lang="en" className="mt-3 text-lg leading-relaxed text-white/90 [font-family:var(--sky-serif)]">“{review.quote.split("\n\n")[1]}”</blockquote>
              <figcaption className="mt-4 flex items-center gap-3 text-sm text-white/75">
                {review.photo && <img src={review.photo} alt="" width={44} height={44} className="h-11 w-11 rounded-full object-cover" />}
                <span><b className="block text-white">{review.name}</b>{review.role}</span>
              </figcaption>
            </figure>
          )}
        </div>
      </div>
    </div>
  );
}
