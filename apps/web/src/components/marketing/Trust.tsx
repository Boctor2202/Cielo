import { Link } from "@/i18n/navigation";
import { FOUNDER } from "@/content/founder";
import { useLocale, useTranslations } from "next-intl";
import { SITE } from "@/config/site";

/**
 * Proof sections that stay hidden until real content is filled in SITE (testimonials, thirdParty, founder).
 * Nothing here is ever invented: an empty list renders nothing.
 */
export function Testimonials() {
  const t = useTranslations("trust");
  if (SITE.testimonials.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h2 className="text-center text-3xl font-bold tracking-tight">{t("testimonials")}</h2>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {SITE.testimonials.map((q) => (
          <figure key={q.name + q.quote.slice(0, 20)} className="flex flex-col rounded-2xl border border-border bg-surface p-6">
            <blockquote className="flex-1 leading-relaxed">« {q.quote} »</blockquote>
            <figcaption className="mt-5 flex items-center gap-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {q.photo && <img src={q.photo} alt={q.name} width={40} height={40} className="h-10 w-10 rounded-full object-cover" />}
              <span>
                <strong className="block">{q.name}</strong>
                <span className="text-muted">{q.role}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/** Dated third-party proof: store rating, press, school. Hidden while empty. */
export function ThirdPartyProof() {
  const t = useTranslations("trust");
  if (SITE.thirdParty.length === 0) return null;
  return (
    <section className="border-y border-border bg-surface/60" aria-label={t("elsewhere")}>
      <ul className="mx-auto flex max-w-6xl flex-wrap justify-center gap-x-10 gap-y-3 px-4 py-6 text-sm sm:px-6">
        {SITE.thirdParty.map((p) => {
          const body = (
            <>
              <strong>{p.label}</strong> <span>{p.value}</span> <span className="text-muted">· {p.date}</span>
            </>
          );
          return <li key={p.label + p.date}>{p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{body}</a> : body}</li>;
        })}
      </ul>
    </section>
  );
}

/** The founder, with face and story: in full on the about page, a short version with a link on the home page. */
export function FounderBlock({ short = false }: { short?: boolean }) {
  const f = FOUNDER.text[useLocale() as keyof typeof FOUNDER.text];
  return (
    <section className={`mx-auto px-4 sm:px-6 ${short ? "max-w-3xl py-16" : "max-w-5xl py-12"}`}>
      <div className={`grid items-start gap-8 ${short ? "sm:grid-cols-[180px_1fr]" : "md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-12"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={FOUNDER.photo} alt={`${SITE.company.publisher}, ${f.role}`} width={FOUNDER.width} height={FOUNDER.height} loading={short ? "lazy" : undefined} className={`h-auto w-full rounded-2xl ${short ? "max-w-[220px]" : "max-w-md md:sticky md:top-24"}`} />
        <div>
          <h2 className={`font-bold tracking-tight ${short ? "text-2xl" : "text-3xl"}`}>{f.heading}</h2>
          <p className="mt-3 font-semibold">{SITE.company.publisher}</p>
          <p className="text-sm text-muted">{f.role}</p>
          {(short ? [f.short] : f.bio).map((x) => (
            <p key={x.slice(0, 24)} className="mt-4 leading-relaxed">{x}</p>
          ))}
          {short && (
            <p className="mt-4">
              <Link href="/a-propos" className="font-semibold text-accent">{f.more} →</Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
