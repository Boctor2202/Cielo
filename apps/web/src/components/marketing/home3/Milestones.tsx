/* eslint-disable @next/next/no-img-element */
import { useLocale, useTranslations } from "next-intl";
import { badgeEmblemSvg, HOUR_LEVELS, TIER_COLORS, tierOfRank, DISCOVERY_SERIES, type DiscoveryId } from "@cielo/core";

/* The milestones, with the app's own badge drawings. The demo pilot has 1,848 h. */

const DEMO_MIN = 1848 * 60 + 4;
const WALL: DiscoveryId[] = ["firstNight", "nightLandings50", "landings500", "airports100", "countries10", "earthLap", "long1000", "types3"];

function emblem(id: DiscoveryId) {
  const s = DISCOVERY_SERIES.find((x) => x.steps.some((st) => st.id === id))!;
  const rank = s.steps.findIndex((st) => st.id === id) + 1;
  const svg = badgeEmblemSvg({ series: s.series, id, tier: tierOfRank(rank, s.steps.length), rank, of: s.steps.length, size: 220 });
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function Milestones() {
  const t = useTranslations("home3");
  const badges = useTranslations("app.badges");
  const locale = useLocale();
  const number = new Intl.NumberFormat(locale);
  const hours = DEMO_MIN / 60;
  const next = HOUR_LEVELS.find((l) => l.hours > hours)!;
  const from = [...HOUR_LEVELS].reverse().find((l) => l.hours <= hours)!.hours;
  return (
    <div className="h3-ms">
      <div aria-hidden className="h3-starfield" />
      <div className="h3-rv h3-ms-head">
        <h2>{t("msTitle")} <span>{t("msTitle2")}</span></h2>
        <p>{t("msText")}</p>
      </div>
      <div className="h3-ms-top">
        <div className="h3-rv h3-unlock">
          <span className="h3-unlock-tag">{t("msNew")}</span>
          <div className="h3-medal">
            <i aria-hidden className="h3-rays" />
            {Array.from({ length: 16 }, (_, i) => (
              <i key={i} aria-hidden className="h3-confetti" style={{ "--a": `${i * 22.5}deg`, animationDelay: `${(i % 4) * 0.12}s`, background: ["#4ade80", "#fde68a", "#7dd3fc", "#e9d5ff"][i % 4] } as React.CSSProperties} />
            ))}
            <img src={emblem("airports100")} alt="" width={220} height={234} />
          </div>
          <b>{badges("d.airports100")}</b>
          <span>{badges("dd.airports100")}</span>
        </div>
        <ul className="h3-wall">
          {WALL.map((id, i) => (
            <li key={id} className="h3-pop" style={{ animationDelay: `${i * 0.1}s` }}>
              <img src={emblem(id)} alt="" width={96} height={102} loading="lazy" style={{ animationDelay: `${i * 0.35}s` }} />
              <b>{badges(`d.${id}`)}</b>
              <span>{id === "firstNight" ? t("msFirstNight") : badges(`dd.${id}`)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="h3-rv h3-levels">
        <div className="h3-levels-head">
          <b>{t("msLevels")}</b>
          <span>{t("msToNext", { left: number.format(Math.ceil(next.hours - hours)), next: number.format(next.hours) })}</span>
        </div>
        <div className="h3-levels-bar"><i className="h3-fill" style={{ width: `${((hours - from) / (next.hours - from)) * 100}%` }} /></div>
        <ol>
          {HOUR_LEVELS.map((l, i) => (
            <li key={l.hours} className={`h3-pop ${l.hours <= hours ? "h3-got" : l === next ? "h3-next" : ""}`} style={{ animationDelay: `${i * 0.07}s`, "--m1": TIER_COLORS[l.tier][0], "--m2": TIER_COLORS[l.tier][1] } as React.CSSProperties}>
              {number.format(l.hours)} h
            </li>
          ))}
        </ol>
      </div>
      <p className="h3-ms-count">{t("msCount")}</p>
    </div>
  );
}
