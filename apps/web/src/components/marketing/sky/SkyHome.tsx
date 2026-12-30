/* eslint-disable @next/next/no-img-element */
import { ArrowRight } from "lucide-react";
import { useLocale, useMessages, useTranslations } from "next-intl";
import { Fraunces } from "next/font/google";
import { Link } from "@/i18n/navigation";
import { SITE } from "@/config/site";
import { Shot } from "../Shot";
import { StoreBadges } from "../sections";
import { HeroScreens, PhoneCycle } from "../HomeV2";

const serif = Fraunces({ subsets: ["latin", "latin-ext"], weight: ["500", "600"], display: "swap", variable: "--sky-serif" });

/** Given to SkyShell: every section title under the sky, prices included, wears the serif of the main heading. */
export const skySerif = serif.variable;

/* The home page, "from day to night": the pilot's day told section by section over a sky that turns from day to
 * dusk to night (SkyShell). Every text comes from the site's translations, every screen is the real app. */

/** the title style of every section, shared with the pages that wear the same sky */
export const skyH2 = `${serif.className} text-balance text-[2.1rem] font-medium leading-[1.08] tracking-[-0.01em] sm:text-5xl`;
const lead = "mt-5 max-w-xl text-lg leading-relaxed text-white/85 [text-shadow:0_1px_12px_rgba(0,0,0,.35)]";

export function Points({ items }: { items: string[] }) {
  return (
    <ul className="sky-rv d2 mt-7 max-w-xl divide-y divide-white/15 border-y border-white/15">
      {items.map((p) => (
        <li key={p} className="py-3 text-[15px] text-white/85">{p}</li>
      ))}
    </ul>
  );
}

/** A text and a real screen side by side; `flip` puts the screen first on large screens. */
export function Feature({ title, text, points, shot, alt, flip = false, mark }: { title: string; text: string; points?: string[]; shot: React.ReactNode; alt?: string; flip?: boolean; mark?: "dusk" | "night" }) {
  return (
    <section data-sky={mark} className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-12 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:py-16">
      <div className={flip ? "lg:order-2" : ""}>
        <h2 className={`sky-rv ${skyH2}`}>{title}</h2>
        <p className={`sky-rv d1 ${lead}`}>{text}</p>
        {points && <Points items={points} />}
      </div>
      <div className={flip ? "lg:order-1" : ""} aria-label={alt}>
        {shot}
      </div>
    </section>
  );
}

/** `dark`: the app in its dark mode whatever the page's theme (the dusk and night sections). */
export function Screen({ name, alt, float = 1, dark = false }: { name: string; alt: string; float?: number; dark?: boolean }) {
  return (
    <div data-theme={dark ? "dark" : undefined} data-float={float} className="overflow-hidden rounded-2xl border border-white/20 bg-[#0b1626] shadow-[0_40px_90px_-30px_rgba(0,0,0,.75)] will-change-transform">
      <Shot name={name} alt={alt} className="block h-auto w-full" />
    </div>
  );
}

const split = (s: string) => s.split("|");

type HeroCopy = { keyword: string; title: string; subtitle: string; note: string; cta: string; quote?: { text: string; name: string; rating?: number } };

/** `copy`: another page under the same sky (the "pilot logbook" landing page) brings its own words. That page is
 *  where the ads land, so on a phone it is tighter: the app is in sight without scrolling. */
export function SkyHero({ copy }: { copy?: HeroCopy }) {
  const t = useTranslations("hero");
  const trial = SITE.pricing.trialDays;
  return (
    <section className={`mx-auto grid min-h-[calc(100svh-4rem)] max-w-6xl items-center gap-10 px-5 sm:px-6 lg:grid-cols-[1.25fr_1fr] lg:gap-12 ${copy ? "py-7 sm:py-16" : "py-16"}`}>
      <div>
        {/* the search keywords lead the page's main heading, in every language */}
        <h1>
          <span className="sky-rv block text-xs font-semibold uppercase tracking-[0.2em] text-white/80 sm:text-sm">{copy?.keyword ?? t("keyword")}</span>
          <span className={`sky-rv d1 block max-w-4xl text-balance ${serif.className} ${copy ? "mt-3 text-[2.1rem]" : "mt-4 text-[2.9rem]"} font-medium leading-[1.02] tracking-[-0.02em] sm:text-6xl lg:text-[4.2rem]`}>{copy?.title ?? t("title")}</span>
        </h1>
        <p className={`sky-rv d2 ${lead} ${copy ? "max-sm:mt-3 max-sm:text-base max-sm:leading-snug" : ""}`}>{copy?.subtitle ?? t("subtitle")}</p>
        <div className={`sky-rv d2 flex flex-wrap items-center gap-4 ${copy ? "mt-5 sm:mt-9" : "mt-9"}`}>
          <Link href="/inscription" className="btn min-h-12 !bg-white !px-6 text-base !text-[#0A1626] hover:!bg-white/90">
            {(copy?.cta ?? t("ctaTrial")).replace("%TRIAL%", String(trial))} <ArrowRight size={18} aria-hidden />
          </Link>
          <StoreBadges soon={false} />
        </div>
        <p className={`sky-rv d2 text-sm ${copy ? "mt-3 text-white/85 sm:mt-5" : "mt-5 text-white/70"}`}>{(copy?.note ?? t("note")).replace("%TRIAL%", String(trial))}</p>
        {copy?.quote && (
          <figure className="sky-rv d2 mt-4 max-w-xl border-l-2 border-[#22C55E] pl-3 text-sm leading-snug sm:mt-6">
            {copy.quote.rating && <div className="text-[#FBBF24]" role="img" aria-label={`${copy.quote.rating}/5`}>{"★".repeat(copy.quote.rating)}</div>}
            <blockquote className="mt-0.5 text-white/90">“{copy.quote.text}”</blockquote>
            <figcaption className="mt-0.5 text-white/65">{copy.quote.name}</figcaption>
          </figure>
        )}
        {/* on a phone the app rises under the text, as on the previous home page */}
        <div className={`mx-auto h-[316px] w-[250px] overflow-hidden pt-4 sm:h-[396px] sm:w-[300px] lg:hidden ${copy ? "mt-3 sm:mt-10" : "mt-10"}`}>
          <PhoneCycle />
        </div>
      </div>
      {/* the computer, the iPad and the iPhone (large screens) */}
      <HeroScreens />
    </section>
  );
}

export function SkyDay() {
  const t = useTranslations("home2");
  return (
    <>
      <Feature title={t("more.roster.t")} text={t("more.roster.d")} points={[t("showcase.roster.text")]} shot={<Screen name="roster" alt={t("showcase.roster.tab")} />} />
      <Feature flip title={t("demo.title")} text={t("demo.text")} points={[t("more.live.t") + ": " + t("more.live.d"), t("more.exports.d")]} shot={<Screen name="logbook" alt={t("showcase.logbook.tab")} float={-1} />} />
      <Feature title={t("steps.import.title")} text={t("steps.import.text")} points={split(t("steps.import.tags"))} shot={<Screen name="import" alt={t("steps.import.label")} />} />
    </>
  );
}

export function SkyDusk() {
  const t = useTranslations("home2");
  const s = useTranslations("sky");
  return (
    <>
      <section data-sky="dusk" className="mx-auto flex min-h-[50svh] max-w-5xl flex-col justify-center px-5 py-16 text-center sm:px-6">
        <h2 className={`sky-rv ${serif.className} text-balance text-[2.4rem] font-medium leading-[1.05] sm:text-6xl`}>{s("dusk.title")}</h2>
        <p className={`sky-rv d1 mx-auto ${lead}`}>{s("dusk.text")}</p>
      </section>
      <Feature flip title={t("steps.ftl.title")} text={t("steps.ftl.text")} points={split(t("steps.ftl.tags"))} shot={<Screen dark name="ftl" alt={t("steps.ftl.label")} float={-1} />} />
      <Feature
        title={t("more.layovers.t")}
        text={t("more.layovers.d")}
        points={[s("layovers.p1"), s("layovers.p2")]}
        shot={
          <div data-float="1" className="mx-auto w-[min(340px,82vw)] rounded-[44px] border border-white/20 bg-[#0b1220] p-2.5 shadow-[0_30px_80px_rgba(0,0,0,.5)] will-change-transform">
            <img src="/screens/en/layovers-places.webp" alt={s("layovers.alt")} width={600} height={1168} loading="lazy" decoding="async" className="block h-auto w-full rounded-[34px]" />
          </div>
        }
      />
    </>
  );
}

export function SkyNight() {
  const t = useTranslations("home2");
  return (
    <>
      <Feature mark="night" flip title={t("steps.licences.title")} text={t("steps.licences.text")} points={split(t("steps.licences.tags"))} shot={<Screen dark name="licenses" alt={t("steps.licences.label")} float={-1} />} />
      <Feature title={t("more.audit.t")} text={t("more.audit.d")} points={[t("more.lead")]} shot={<Screen dark name="audit" alt={t("more.audit.t")} />} />
      <Feature flip title={t("steps.signature.title")} text={t("steps.signature.text")} points={split(t("steps.signature.tags"))} shot={<Screen dark name="signature" alt={t("steps.signature.label")} float={-1} />} />
      <Feature title={t("steps.jobs.title")} text={t("steps.jobs.text")} points={[...split(t("steps.jobs.tags")), t("more.cv.d")]} shot={<Screen dark name="jobs" alt={t("steps.jobs.label")} />} />
      <Feature flip title={t("steps.map.title")} text={t("steps.map.text")} points={split(t("steps.map.tags"))} shot={<Screen dark name="map" alt={t("steps.map.label")} float={-1} />} />
    </>
  );
}

export function SkyPocket() {
  const t = useTranslations("home2");
  const h = useTranslations("hero");
  const m = useMessages() as unknown as { home2: { mobile: { points: string[] } } };
  const lang = useLocale() === "fr" ? "fr" : "en";
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-6 lg:grid-cols-2">
      <div>
        <h2 className={`sky-rv ${skyH2}`}>{t("mobile.title")}</h2>
        <p className={`sky-rv d1 ${lead}`}>{t("mobile.text")}</p>
        <Points items={m.home2.mobile.points} />
        <StoreBadges className="sky-rv d2 mt-8 [&_.store-soon]:!text-white/75" />
      </div>
      <div className="relative mx-auto h-[440px] w-full max-w-[460px] sm:h-[560px]">
        <div data-float="-1" className="absolute right-0 top-0 w-[62%] overflow-hidden rounded-[26px] border-[9px] border-[#0b0b0e] bg-[#0b0b0e] shadow-[0_40px_80px_-25px_rgba(0,0,0,.75)] will-change-transform">
          <img src={`/immersive/tablet-logbook-${lang}.webp`} alt={h("tabletAlt")} width={800} height={1184} loading="lazy" className="block h-auto w-full rounded-[17px]" />
        </div>
        <div data-theme="dark" data-float="1" className="absolute bottom-0 left-[6%] w-[34%] overflow-hidden rounded-[30px] border-[7px] border-[#0b0b0e] bg-[#0b0b0e] shadow-[0_40px_80px_-20px_rgba(0,0,0,.8)] will-change-transform">
          <Shot name="mobile-dashboard" alt={t("phones.dashboard")} className="block h-auto w-full rounded-[23px]" />
        </div>
      </div>
    </section>
  );
}

export function SkyMore() {
  const t = useTranslations("home2");
  const keys = ["faa", "radar", "roger", "cv", "badges", "offline"] as const;
  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
      <h2 className={`sky-rv ${skyH2}`}>{t("more.title")}</h2>
      <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {keys.map((k, i) => (
          <div key={k} className={`sky-rv ${i % 3 ? "d" + (i % 3) : ""} border-t border-white/20 pt-5`}>
            <h3 className="text-lg font-semibold">{t(`more.${k}.t`)}</h3>
            <p className="mt-2 leading-relaxed text-white/75">{t(`more.${k}.d`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function SkySwitch() {
  const o = useTranslations("offer");
  const h = useTranslations("how");
  const m = useMessages() as unknown as { offer: { items: string[] }; how: { steps: { t: string; d: string }[] } };
  const fill = (s: string) => s.replace(/%TRIAL%/g, String(SITE.pricing.trialDays));
  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
      <div className="grid gap-12 lg:grid-cols-2">
        <div>
          <h2 className={`sky-rv ${skyH2}`}>{o("title")}</h2>
          <Points items={m.offer.items.map(fill)} />
          <Link href="/inscription" className="sky-rv d2 btn mt-8 min-h-12 !bg-[#22C55E] !px-6 text-base !text-[#052e16] hover:!bg-[#86EFAC]">
            {o("cta")} <ArrowRight size={18} aria-hidden />
          </Link>
          <p className="sky-rv d2 mt-4 max-w-md text-sm text-white/60">{o("fine")}</p>
        </div>
        <div>
          <p className="sky-rv text-xs font-semibold uppercase tracking-[0.2em] text-white/60">{h("label")}</p>
          <h3 className={`sky-rv d1 mt-3 ${serif.className} text-3xl font-medium leading-tight`}>{h("title")}</h3>
          <ol className="mt-8 space-y-7">
            {m.how.steps.map((s, i) => (
              <li key={s.t} className={`sky-rv ${i ? "d" + i : ""}`}>
                <h4 className="text-lg font-semibold">{s.t}</h4>
                <p className="mt-1.5 leading-relaxed text-white/75">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function SkyTestimonials() {
  const t = useTranslations("trust");
  if (SITE.testimonials.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
      <h2 className={`sky-rv ${skyH2}`}>{t("testimonials")}</h2>
      <div className={`mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 ${SITE.testimonials.length % 3 === 0 ? "lg:grid-cols-3" : ""}`}>
        {SITE.testimonials.map((q, i) => (
          <figure key={q.name} className={`sky-rv ${i ? `d${Math.min(i, 2)}` : ""} flex min-w-0 flex-col gap-6 rounded-2xl border border-white/15 bg-[#081226]/85 p-7 backdrop-blur-sm`}>
            {q.rating && (
              <div className="flex gap-1 text-[22px] leading-none text-[#FBBF24]" role="img" aria-label={`${q.rating}/5`}>
                {Array.from({ length: q.rating }, (_, k) => (
                  <span key={k} aria-hidden>★</span>
                ))}
              </div>
            )}
            <blockquote className={`${serif.className} -mt-2 space-y-3 text-[19px] leading-relaxed text-white/90`}>
              {q.title && <strong className="block text-2xl font-semibold text-white">{q.title}</strong>}
              {q.quote.split("\n\n").map((p) => (
                <p key={p.slice(0, 24)} className="whitespace-pre-line">{p}</p>
              ))}
            </blockquote>
            <figcaption className="mt-auto flex items-center gap-4">
              {q.photo && <img src={q.photo} alt={q.name} width={64} height={64} loading="lazy" className="h-16 w-16 rounded-full border-2 border-[#22C55E] object-cover" />}
              <span>
                <b className="block">{q.name}</b>
                <span className="text-sm text-white/65">
                  {q.role.split(" · ").map((r, k, a) => (
                    <span key={r} className={r.length <= 24 ? "whitespace-nowrap" : ""}>
                      {r}
                      {k < a.length - 1 ? " · " : ""}
                    </span>
                  ))}
                </span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/** Existing blocks (prices, ownership, FAQ) on a readable panel over the night sky, in the site's own theme. */
export function SkyPanel({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <div id={id} className="mx-auto max-w-6xl scroll-mt-20 px-3 py-6 sm:px-6">
      <div className="sky-rv overflow-hidden rounded-3xl border border-white/10 bg-bg/95 text-text shadow-[0_30px_90px_-30px_rgba(0,0,0,.7)]">{children}</div>
    </div>
  );
}

export function SkyEnd() {
  const t = useTranslations("cta");
  return (
    <section className="mx-auto flex min-h-[50svh] max-w-4xl flex-col items-center justify-center px-5 py-20 text-center sm:px-6">
      <h2 className={`sky-rv ${serif.className} text-balance text-[2.6rem] font-medium leading-[1.04] sm:text-6xl`}>{t("title")}</h2>
      <p className={`sky-rv d1 mx-auto ${lead}`}>{t("text")}</p>
      <div className="sky-rv d2 mt-9 flex flex-wrap items-center justify-center gap-4">
        <Link href="/inscription" className="btn min-h-12 !bg-[#22C55E] !px-6 text-base !text-[#052e16] hover:!bg-[#86EFAC]">
          {t("button").replace("%TRIAL%", String(SITE.pricing.trialDays))} <ArrowRight size={18} aria-hidden />
        </Link>
        <StoreBadges soon={false} className="justify-center" />
      </div>
    </section>
  );
}
