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

/* The background is a Google map (public/home/map-<locale>.webp), 520×276 around this centre at this zoom: airports are
 * placed with the same Web Mercator projection so they fall on their cities. */
const CENTER = { lat: 45.3, lon: 7.4 };
const WORLD = 256 * 2 ** 4.05;
const mercator = (lat: number) => 0.5 - Math.log(Math.tan(((45 + lat / 2) * Math.PI) / 180)) / (2 * Math.PI);
const at = (lon: number, lat: number) =>
  [Math.round(260 + ((lon - CENTER.lon) / 360) * WORLD), Math.round(138 + (mercator(lat) - mercator(CENTER.lat)) * WORLD)] as const;
const HUB = at(2.55, 49.0);
const DESTINATIONS = [at(6.1, 46.24), at(-9.13, 38.78), at(23.94, 37.94), at(-0.46, 51.47), at(-3.57, 40.47), at(12.25, 41.8), at(11.79, 48.35), at(14.26, 50.1)];

export function Career() {
  const t = useTranslations("home3");
  const locale = useLocale();
  const number = new Intl.NumberFormat(locale);
  return (
    <>
      <div className="h3-map">
        {/* a static capture of Google Maps, with Google's logo and attribution as its terms require */}
        <img src={`/home/map-${locale}.webp`} width={1560} height={828} alt="" loading="lazy" />
        <svg viewBox="0 0 520 276" role="img" aria-label={t("routesAlt")}>
        {DESTINATIONS.map(([x, y], i) => (
          <g key={`${x}-${y}`}>
            <path className="h3-route" style={{ animationDelay: `${i * 0.15}s` }} d={`M${HUB[0]} ${HUB[1]} Q${(HUB[0] + x) / 2} ${(HUB[1] + y) / 2 - 34} ${x} ${y}`} fill="none" stroke="#15803d" strokeWidth="2.4" strokeLinecap="round" pathLength={1} />
            <circle cx={x} cy={y} r="4" fill="#15803d" stroke="#fff" strokeWidth="1.5" />
          </g>
        ))}
        <circle className="h3-ping" cx={HUB[0]} cy={HUB[1]} r="7" fill="#15803d" />
        </svg>
      </div>
      <div className="h3-figures">
        {[[140675, "NM"], [21, t("airports")], [11, t("countries")]].map(([n, label]) => (
          <div key={label}><b>{number.format(n as number)}</b> <span>{label}</span></div>
        ))}
      </div>
    </>
  );
}
