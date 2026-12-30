/* eslint-disable @next/next/no-img-element */
import { ArrowRight } from "lucide-react";
import { SkyDecor } from "./SkyDecor";
import { Inter_Tight } from "next/font/google";
import { useLocale, useMessages, useTranslations } from "next-intl";
import { moneyTag } from "@cielo/core";
import { SITE } from "@/config/site";
import { FOUNDER } from "@/content/founder";
import { Logo, LogoMark } from "@/components/Logo";
import { Link } from "@/i18n/navigation";
import { Pricing } from "../Pricing";
import { Faq, StoreBadges } from "../sections";
import { MacBook, Phone } from "./devices";
import { Milestones } from "./Milestones";
import { RosterSync } from "./RosterSync";
import { Career, Flights, Lapses, Limits } from "./visuals";
import "./home.css";

const font = Inter_Tight({ subsets: ["latin", "latin-ext"], weight: ["400", "600", "700", "800"], display: "swap" });

/** Where a pilot's history can come from: every one of these is read by the import (core/importFormats). */
const SOURCES = ["LogTen", "ForeFlight", "mccPILOTLOG", "CrewLounge", "MyFlightbook", "Safelog", "Logger", "Excel", "CSV"];

const ICONS = {
  night: ["#a5b4fc", "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"],
  roster: ["#7dd3fc", "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"],
  ftl: ["#86efac", "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M12 8v4l3 2"],
  lic: ["#fcd34d", "M3 6h18v12H3zM7 10h6M7 14h4"],
  audit: ["#86efac", "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M8.5 12l2.5 2.5 4.5-5"],
} as const;

function Title({ children, text }: { children: React.ReactNode; text?: string }) {
  return (
    <div className="h3-rv h3-title">
      <h2>{children}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}

export function Home() {
  const t = useTranslations("home3");
  const more = useTranslations("home2.more");
  const reviews = useTranslations("trust");
  const ownership = useTranslations("ownership");
  const locale = useLocale();
  const messages = useMessages() as unknown as { home3: Record<string, string> };
  const days = SITE.pricing.trialDays;
  const price = new Intl.NumberFormat(moneyTag(locale), { style: "currency", currency: SITE.pricing.currency }).format(SITE.pricing.basic.yearly);
  const lang = locale === "fr" ? "fr" : "en";
  const founder = FOUNDER.text[locale as keyof typeof FOUNDER.text];
  const cta = (className: string) => (
    <Link href="/inscription" className={`h3-cta ${className}`}>
      {t("cta", { days })} <ArrowRight size={18} aria-hidden />
    </Link>
  );

  return (
    <div className={`h3 ${font.className}`}>
      <section className="h3-hero">
        <SkyDecor />
        <div aria-hidden className="h3-halo" />
        <div className="h3-wrap">
          {/* the search words lead the page's main heading */}
          <h1>
            <span className="h3-in h3-kicker"><LogoMark size={28} />{t("keyword")}</span>
            <span className="h3-in h3-d2 h3-h1">{t("title")}</span>
          </h1>
          <p className="h3-in h3-d3 h3-lead">{t("subtitle")}</p>
          <div className="h3-in h3-d4 h3-actions">
            {cta("h3-dark")}
            <StoreBadges soon={false} />
          </div>
          <p className="h3-in h3-d4 h3-note">{t("note", { price })}</p>
        </div>
        <div className="h3-fan">
          <Phone src="/home/logbook.webp" alt={t("altLogbook")} className="h3-left" priority />
          <Phone src="/home/radar.webp" alt={t("altRadar")} className="h3-right" priority />
          <Phone src="/home/dashboard.webp" alt={t("altDashboard")} className="h3-mid" priority />
          {([["chipNight", "chipNightSub"], ["chipRecency", "chipRecencySub"], ["chipAudit", null]] as const).map(([a, b], i) => (
            <div key={a} className={`h3-chip h3-chip-${i + 1}`}>
              <b>{t(a)}</b>
              <span><i aria-hidden>● </i>{b ? t(b) : "Max"}</span>
            </div>
          ))}
        </div>
        <div className="h3-wrap">
          <dl className="h3-rv h3-stats">
            {([["5", "statFormats"], ["17", "statChecks"], [String(days), "statDays"]] as const).map(([n, k]) => (
              <div key={k}><dt>{t(k)}</dt><dd>{n}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <section className="h3-section">
        <Title text={t("importText")}>{t("importTitle")} <span className="h3-soft">{t("importTitle2")}</span></Title>
        <ul className="h3-sr">{SOURCES.map((s) => <li key={s}>{s}</li>)}</ul>
        <div aria-hidden className="h3-marquee">
          <div>{[...SOURCES, ...SOURCES].map((s, i) => <span key={i}>{s}</span>)}</div>
        </div>
      </section>

      <section id="roster" className="h3-section h3-wrap">
        <RosterSync />
      </section>

      <section className="h3-section h3-wrap">
        <div className="h3-stage">
          <h2 className="h3-rv">{t("stageTitle")}<br /><span>{t("stageTitle2")}</span></h2>
          <div className="h3-stage-row">
            <ul className="h3-cards">
              {(Object.keys(ICONS) as (keyof typeof ICONS)[]).map((k) => (
                <li key={k} className="h3-slide">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={ICONS[k][0]} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICONS[k][1]} /></svg>
                  <div><b>{messages.home3[`${k}T`]}</b><span>{messages.home3[`${k}D`]}</span></div>
                </li>
              ))}
            </ul>
            <div className="h3-tilt">
              <Phone src="/home/logbook.webp" alt={t("altLogbook")} />
            </div>
          </div>
        </div>
      </section>

      <section className="h3-section h3-wrap">
        <Title text={t("devicesText")}>{t("devicesTitle")}</Title>
        <div className="h3-rv h3-devices">
          <MacBook src={`/screens/${lang}/light/dashboard.webp`} alt={t("altWeb")} />
          <Phone src="/home/import.webp" alt={t("altImport")} />
        </div>
      </section>

      <section id="features" className="h3-section h3-wrap">
        <Title text={t("legalText")}>{t("legalTitle")}</Title>
        <div className="h3-bento">
          <div className="h3-rv h3-tile h3-night h3-wide"><div><h3>{t("limitsT")}</h3><p>{t("limitsD")}</p></div><Limits /></div>
          <div className="h3-rv h3-tile h3-sun"><div><h3>{t("lapsesT")}</h3><p>{t("lapsesD")}</p></div><Lapses /></div>
          <div className="h3-rv h3-tile h3-sky"><div><h3>{t("flightsT")}</h3><p>{t("flightsD")}</p></div><Flights /></div>
          <div className="h3-rv h3-tile h3-night h3-wide"><div><h3>{t("careerT")}</h3><p>{t("careerD")}</p></div><div><Career /></div></div>
        </div>
        <p className="h3-illus">{t("illus")}</p>
      </section>

      <section id="milestones" className="h3-section h3-wrap">
        <Milestones />
      </section>

      <section className="h3-section h3-wrap">
        <Title>{more("title")}</Title>
        <ul className="h3-more">
          {(["layovers", "radar", "roger", "live", "faa", "cv", "exports", "offline"] as const).map((k) => (
            <li key={k} className="h3-rv">
              <h3>{more(`${k}.t`)}</h3>
              <p>{more(`${k}.d`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="h3-section h3-wrap">
        <div className="h3-rv h3-yours">
          <h2>{t("yoursTitle")}<br />{t("yoursTitle2")}</h2>
          <div>
            <p>{t.rich("yoursText", { b: (c) => <b>{c}</b> })}</p>
            <Link href="/vos-donnees">{ownership("more")} <ArrowRight size={14} aria-hidden /></Link>
          </div>
        </div>
      </section>

      <section id="reviews" className="h3-section h3-wrap">
        <Title>{t("reviews")}</Title>
        <div className="h3-quotes" aria-label={reviews("testimonials")}>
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

      <section className="h3-section h3-wrap">
        <div className="h3-founder">
          <img className="h3-rv" src={FOUNDER.photo} alt={`${SITE.company.publisher}, ${founder.role}`} width={FOUNDER.width} height={FOUNDER.height} loading="lazy" />
          <div>
            <h2>{founder.heading}</h2>
            {founder.bio.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
            <p className="h3-sign">{SITE.company.publisher}<span>{founder.role}</span></p>
          </div>
        </div>
      </section>

      <section className="h3-section h3-wrap">
        {/* the prices and the questions keep the app's own dark cards */}
        <div id="pricing" data-theme="dark" className="h3-panel">
          <Pricing showCompare={false} />
          <Faq />
        </div>
      </section>

      <section className="h3-section h3-wrap h3-last">
        <div className="h3-rv h3-final">
          <div className="h3-brand"><LogoMark size={64} /><Logo /></div>
          <h2>{t("finalTitle")}</h2>
          <p>{t("finalText", { days })}</p>
          {cta("h3-light")}
        </div>
      </section>
    </div>
  );
}
