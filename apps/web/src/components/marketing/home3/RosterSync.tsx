/* eslint-disable @next/next/no-img-element */
import { ArrowDown, Check, RefreshCw, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { LogoMark } from "@/components/Logo";

/* The calendars and crew software a roster comes from, each with its own logo (public/logos). */
const SOURCES = [
  ["iCloud", "/logos/icloud.svg"],
  ["Google", "/logos/google-calendar.svg"],
  ["Outlook", "/logos/outlook.svg"],
  ["Leon", "/logos/leon.svg"],
  ["AIMS", "/logos/aims.webp"],
] as const;

/* The roster sync, drawn: the calendar link, the duties dropping into the week, the flown leg becoming a flight.
 * The duties are the demo pilot's. */
export function RosterSync() {
  const t = useTranslations("home3");
  const week = [
    ["LFPO-LIRF", "LIRF-LFPO"],
    [t("rsReserve")],
    [t("rsRest")],
    ["LFPO-LPPT", "LPPT-LFPO"],
  ];
  const kind = ["h3-duty-flight", "h3-duty-standby", "h3-duty-off", "h3-duty-flight"];
  return (
    <div className="h3-rs">
      <div className="h3-rv h3-rs-text">
        <span className="h3-rs-max">{t("rsMax")}</span>
        <h2>{t("rsTitle")} <span>{t("rsTitle2")}</span></h2>
        <p>{t("rsText")}</p>
        <p className="h3-rs-file">{t("rsFile")}</p>
      </div>
      <div className="h3-rs-flow">
        <ul className="h3-sources">
          {[...SOURCES, [t("rsPortal"), null] as const].map(([name, logo], i) => (
            <li key={name} className="h3-pop" style={{ animationDelay: `${i * 0.12}s` }}>
              <i aria-hidden>{logo ? <img src={logo} alt="" width={22} height={22} loading="lazy" /> : <Users size={18} />}</i>
              {name}
            </li>
          ))}
        </ul>
        <div aria-hidden className="h3-wire"><i /><i /><i /></div>
        <div className="h3-week">
          <div className="h3-week-head">
            <b className="h3-week-brand"><LogoMark size={26} />{t("rsFeed")}</b>
            <span><RefreshCw size={14} aria-hidden className="h3-spin" /> {t("rsSync")}</span>
          </div>
          <div className="h3-days">
            {t("rsDays").split("|").map((d, i) => (
              <div key={d}>
                <em>{d}</em>
                {week[i]!.map((duty, j) => (
                  <span key={duty} className={`h3-duty ${kind[i]}`} style={{ animationDelay: `${0.5 + i * 0.35 + j * 0.15}s` }}>{duty}</span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <ArrowDown size={22} aria-hidden className="h3-down" />
        <div className="h3-logged">
          <span className="h3-check"><Check size={18} aria-hidden /></span>
          <div><b>LFPO → LIRF</b><span>{t("rsFlown")} · {t("rsLogged")}</span></div>
        </div>
      </div>
    </div>
  );
}
