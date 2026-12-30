import { useLocale, useTranslations } from "next-intl";

/* Four things Geardown works out, drawn rather than screenshotted. The figures are the demo pilot's. */

const RING = 2 * Math.PI * 46;

export function Limits() {
  const t = useTranslations("home3");
  const rings = [
    { left: "47:43", label: t("duty7"), frac: 0.2 },
    { left: "65:49", label: t("flight28"), frac: 0.34 },
    { left: "447:44", label: t("flight12"), frac: 0.55 },
  ];
  return (
    <div className="h3-rings">
      {rings.map((r, i) => (
        <div key={r.left}>
          <svg viewBox="0 0 120 120" role="img" aria-label={`${r.left} ${t("left")}, ${r.label}`}>
            <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="11" />
            <circle className="h3-arc" style={{ animationDelay: `${0.1 + i * 0.2}s` }} cx="60" cy="60" r="46" fill="none" stroke="#3ee08f" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${Math.round(RING * r.frac)} 999`} transform="rotate(-90 60 60)" />
            <text x="60" y="62" textAnchor="middle" fill="#fff" fontSize="21" fontWeight="800">{r.left}</text>
            <text x="60" y="78" textAnchor="middle" fill="#8d97ab" fontSize="10">{t("left")}</text>
          </svg>
          <span>{r.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Lapses() {
  const t = useTranslations("home3");
  const rows = [
    { label: t("medical"), n: 25, color: "#b45309", frac: 12 },
    { label: t("typeRating"), n: 140, color: "#15803d", frac: 40 },
    { label: t("sep"), n: 300, color: "#15803d", frac: 80 },
  ];
  return (
    <div className="h3-stack">
      {rows.map((r, i) => (
        <div key={r.label} className="h3-slide h3-white" style={{ marginLeft: i * 18 }}>
          <div className="h3-row">
            <b>{r.label}</b>
            <strong style={{ color: r.color }}>{t("days", { n: r.n })}</strong>
          </div>
          <div className="h3-bar"><i className="h3-fill" style={{ width: `${r.frac}%`, background: r.color }} /></div>
        </div>
      ))}
    </div>
  );
}

export function Flights() {
  const t = useTranslations("home3");
  const legs = [
    ["LSGG", "LFPO", "1:17", -1.6],
    ["LFPO", "LSGG", "1:10", 1],
    ["LPPT", "LFPO", "2:33", -0.6],
  ] as const;
  return (
    <div>
      <div className="h3-stack">
        {legs.map(([from, to, time, tilt]) => (
          <div key={from + to} className="h3-white h3-leg" style={{ transform: `rotate(${tilt}deg)` }}>
            <b>{from}</b>
            <span><em>{time}</em></span>
            <b>{to}</b>
            <small>PICUS</small>
          </div>
        ))}
      </div>
      <div className="h3-total"><span>{t("total")}</span><span>1916:04</span></div>
    </div>
  );
}

const at = (lon: number, lat: number) => [Math.round((lon + 12) * 13.5 + 14), Math.round((55 - lat) * 14 + 10)] as const;
const HUB = at(2.4, 48.7);
const DESTINATIONS = [at(6.1, 46.2), at(-9.1, 38.8), at(23.9, 37.9), at(-0.45, 51.5), at(-3.6, 40.5), at(12.25, 41.8), at(11.8, 48.35), at(14.3, 50.1)];
const DOTS = Array.from({ length: 29 }, (_, x) => 12 + x * 18).flatMap((x) => Array.from({ length: 15 }, (_, y) => [x, 12 + y * 18] as const));

export function Career() {
  const t = useTranslations("home3");
  const number = new Intl.NumberFormat(useLocale());
  return (
    <>
      <svg viewBox="0 0 520 276" role="img" aria-label={t("routesAlt")} className="h3-map">
        {DOTS.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" fill="rgba(255,255,255,.13)" />
        ))}
        {DESTINATIONS.map(([x, y], i) => (
          <g key={`${x}-${y}`}>
            <path className="h3-route" style={{ animationDelay: `${i * 0.15}s` }} d={`M${HUB[0]} ${HUB[1]} Q${(HUB[0] + x) / 2} ${(HUB[1] + y) / 2 - 34} ${x} ${y}`} fill="none" stroke="#3ee08f" strokeWidth="2" strokeLinecap="round" pathLength={1} />
            <circle cx={x} cy={y} r="4" fill="#fff" />
          </g>
        ))}
        <circle className="h3-ping" cx={HUB[0]} cy={HUB[1]} r="7" fill="#3ee08f" />
      </svg>
      <div className="h3-figures">
        {[[140675, "NM"], [21, t("airports")], [11, t("countries")]].map(([n, label]) => (
          <div key={label}><b>{number.format(n as number)}</b> <span>{label}</span></div>
        ))}
      </div>
    </>
  );
}
