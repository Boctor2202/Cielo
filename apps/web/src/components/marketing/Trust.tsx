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

/** The founder, with face and bio. Hidden until SITE.founder is filled. */
export function FounderBlock() {
  const t = useTranslations("trust");
  const locale = useLocale();
  const f = SITE.founder;
  if (!f) return null;
  const bio = f.bio[locale] ?? f.bio.en;
  const role = f.role[locale] ?? f.role.en;
  if (!bio) return null;
  return (
    <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h2 className="text-3xl font-bold tracking-tight">{t("founder")}</h2>
      <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={f.photo} alt={SITE.company.publisher} width={128} height={128} className="h-32 w-32 shrink-0 rounded-2xl object-cover" />
        <div>
          <p className="font-semibold">{SITE.company.publisher}</p>
          {role && <p className="text-sm text-muted">{role}</p>}
          <p className="mt-4 leading-relaxed">{bio}</p>
        </div>
      </div>
    </section>
  );
}
