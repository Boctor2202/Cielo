/* eslint-disable @next/next/no-img-element */
import { useTranslations } from "next-intl";
import { SITE } from "@/config/site";

/** The pilots' published reviews, and the five-star badge at the top of a page that leads to them. */
export function TrustBadge() {
  // in English on every language, as aviation says it
  return (
    <a href="#reviews" lang="en" className="h3-in h3-trust">
      <span aria-hidden>★★★★★</span>
      <b>Trusted by pilots</b>
    </a>
  );
}

export function Reviews() {
  const t = useTranslations("home3");
  const trust = useTranslations("trust");
  return (
    <section id="reviews" className="h3-section h3-wrap">
      <div className="h3-rv h3-title">
        <h2>{t("reviews")}</h2>
      </div>
      <div className="h3-quotes" aria-label={trust("testimonials")}>
        {SITE.testimonials.map((q) => (
          <figure key={q.name} className="h3-rv">
            {q.rating && <div className="h3-stars" role="img" aria-label={`${q.rating}/5`}>{"★".repeat(q.rating)}</div>}
            <blockquote>“{q.quote}”</blockquote>
            <figcaption>
              {q.photo && <img src={q.photo} alt="" width={48} height={48} loading="lazy" />}
              <span><b>{q.name}</b>{q.role}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
