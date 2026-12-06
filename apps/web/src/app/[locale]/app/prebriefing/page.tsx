"use client";

import { AlertTriangle, ChevronDown, ChevronUp, Loader2, MapPin, Moon, Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  computeRecency,
  DEFAULT_FTL_SETTINGS,
  formatDuration,
  legNight,
  legNotams,
  notamGeometry,
  notamImportance,
  notamLevels,
  notamScheduleText,
  notamSpan,
  notamTiming,
  suggestAlternates,
  upcomingRotations,
  type AlternateSite,
  type FtlSettings,
  type Notam,
  type NotamBulletin,
  type NotamRole,
  type PrebriefLeg,
  type PrebriefRotation,
} from "@cielo/core";
import { Card, Empty, PageTitle } from "@/components/app/ui";
import { AirportInput } from "@/components/app/AirportInput";
import { CATEGORY_COLOR, WeatherBody, fetchWeather } from "@/components/app/AirportWeather";
import { IMPORTANCE_COLOR, NotamMap, type MapAirport, type MapNotam } from "@/components/app/NotamMap";

/** Radius shown around an airport when the map zooms on it (NM). */
const AIRPORT_ZOOM_NM = 12;
import { useAirports } from "@/lib/airports";
import { useFlights, usePilot, useTable } from "@/lib/hooks";
import { Link } from "@/i18n/navigation";

type Lang = "fr" | "en" | "es" | "de";
type Bulletin = NotamBulletin & { source: string; fetchedAt: string };

// ------------------------------------------------------------------ data

const notamCache = new Map<string, Promise<Bulletin | null>>();
function fetchNotams(leg: PrebriefLeg, alts: string[], fresh = false): Promise<Bulletin | null> {
  const from = new Date(Date.parse(leg.stdUtc) - 60 * 60_000).toISOString();
  const hours = Math.ceil((Date.parse(leg.staUtc) - Date.parse(leg.stdUtc)) / 3600_000) + 4;
  const url = `/api/notams?dep=${leg.dep}&dest=${leg.arr}&alt=${alts.join(",")}&from=${encodeURIComponent(from)}&hours=${hours}`;
  if (!fresh && notamCache.has(url)) return notamCache.get(url)!;
  const p = fetch(url)
    .then((r) => (r.ok ? (r.json() as Promise<Bulletin>) : null))
    .catch(() => null);
  p.then((v) => v === null && notamCache.delete(url));
  notamCache.set(url, p);
  return p;
}

let runwaysP: Promise<Record<string, [string, number, number, number, number][]>> | null = null;
const loadRunways = () =>
  (runwaysP ??= fetch("/data/runways.json")
    .then((r) => r.json() as Promise<{ airports: Record<string, [string, number, number, number, number][]> }>)
    .then((d) => d.airports)
    .catch(() => ({} as Record<string, [string, number, number, number, number][]>)));

const z = (iso: string) => `${iso.slice(11, 16)}Z`;
function local(iso: string, tz: string | undefined, locale: string) {
  try {
    return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: tz ?? "UTC" }).format(new Date(iso));
  } catch {
    return z(iso);
  }
}
const dayLabel = (iso: string, locale: string) => new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso));
const shortDate = (iso: string, locale: string) => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC", hourCycle: "h23" }).format(new Date(iso)) + "Z";

function useFtlSettings(): FtlSettings {
  const pilot = usePilot();
  const airports = useAirports();
  return useMemo(
    () => ({
      ...DEFAULT_FTL_SETTINGS,
      ...(pilot?.ftlReportMin != null ? { reportBeforeMin: pilot.ftlReportMin } : {}),
      ...(pilot?.ftlReleaseMin != null ? { releaseAfterMin: pilot.ftlReleaseMin } : {}),
      ...(pilot?.homeBaseIcao ? { homeBaseIcao: pilot.homeBaseIcao, homeTimezone: airports?.get(pilot.homeBaseIcao)?.timezone ?? DEFAULT_FTL_SETTINGS.homeTimezone } : {}),
      ...(pilot?.ftlTimezone ? { homeTimezone: pilot.ftlTimezone } : {}),
    }),
    [pilot, airports],
  );
}

/** Alternates the pilot chose for a destination, remembered in this browser. */
function useChosenAlternates(dest: string) {
  const k = `prebrief.alt.${dest}`;
  const [v, setV] = useState<string[] | null>(null);
  useEffect(() => {
    try {
      const s = localStorage.getItem(k);
      setV(s ? (JSON.parse(s) as string[]) : null);
    } catch {
      setV(null);
    }
  }, [k]);
  const save = (list: string[]) => {
    setV(list);
    try {
      localStorage.setItem(k, JSON.stringify(list));
    } catch {
      /* private mode */
    }
  };
  return [v, save] as const;
}

// ------------------------------------------------------------------ page

export default function PrebriefingPage() {
  const t = useTranslations("app.prebrief");
  const locale = useLocale();
  const roster = useTable("roster_events");
  const settings = useFtlSettings();
  const [now] = useState(() => new Date().toISOString());
  const rotations = useMemo(() => (roster ? upcomingRotations(roster, now, settings, 8) : undefined), [roster, now, settings]);
  const [pick, setPick] = useState(0);
  const [manual, setManual] = useState<PrebriefLeg | null>(null);
  const rotation: PrebriefRotation | undefined = manual
    ? { id: "manual", reportUtc: new Date(Date.parse(manual.stdUtc) - settings.reportBeforeMin * 60_000).toISOString(), releaseUtc: new Date(Date.parse(manual.staUtc) + settings.releaseAfterMin * 60_000).toISOString(), reportKnown: false, releaseKnown: false, legs: [manual] }
    : rotations?.[pick];

  return (
    <div className="space-y-5">
      <PageTitle
        title={t("title")}
        subtitle={rotation ? `${dayLabel(rotation.legs[0]!.stdUtc, locale)} · ${[rotation.legs[0]!.aircraftReg, rotation.legs[0]!.aircraftTypeIcao].filter(Boolean).join(" · ")}${rotation.legs[0]!.aircraftReg || rotation.legs[0]!.aircraftTypeIcao ? " · " : ""}${t("legs", { n: rotation.legs.length })}` : t("subtitle")}
      />

      <p className="flex items-start gap-2 rounded-xl border border-caution/40 bg-caution/10 px-3 py-2 text-sm text-ink">
        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-caution" />
        <span>{t("warning")}</span>
      </p>

      {rotations && rotations.length > 1 && !manual && (
        <div className="flex flex-wrap gap-2">
          {rotations.map((r, i) => (
            <button key={r.id} type="button" onClick={() => setPick(i)} className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${i === pick ? "border-accent bg-accent/10 text-accent" : "border-border text-muted hover:text-ink"}`}>
              {new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(r.legs[0]!.stdUtc))} · {r.legs.map((l) => l.dep).concat(r.legs[r.legs.length - 1]!.arr).join("–")}
            </button>
          ))}
        </div>
      )}

      <ManualLeg value={manual} onChange={(l) => setManual(l)} hasRoster={!!rotations?.length} />

      {roster === undefined ? (
        <p className="flex items-center gap-2 text-sm text-muted"><Loader2 size={14} className="animate-spin" /> {t("loading")}</p>
      ) : !rotation ? (
        <Empty text={t("empty")} action={<Link href="/app/roster" className="text-sm font-semibold text-accent">{t("openRoster")}</Link>} />
      ) : (
        <Rotation key={rotation.id + rotation.legs.map((l) => l.id).join()} rotation={rotation} />
      )}
    </div>
  );
}

function ManualLeg({ value, onChange, hasRoster }: { value: PrebriefLeg | null; onChange: (l: PrebriefLeg | null) => void; hasRoster: boolean }) {
  const t = useTranslations("app.prebrief");
  const [open, setOpen] = useState(false);
  const [dep, setDep] = useState("");
  const [arr, setArr] = useState("");
  const [when, setWhen] = useState(() => new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 16));
  const [block, setBlock] = useState("1:30");
  if (value)
    return (
      <button type="button" onClick={() => onChange(null)} className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
        <X size={14} /> {hasRoster ? t("manual.back") : t("manual.clear")}
      </button>
    );
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
        <Plus size={14} /> {t("manual.open")}
      </button>
    );
  const go = () => {
    const [h, m] = block.split(":").map(Number);
    const min = (h || 0) * 60 + (m || 0) || 90;
    const std = new Date(`${when}:00Z`).toISOString();
    if (!/^[A-Z]{4}$/.test(dep) || !/^[A-Z]{4}$/.test(arr)) return;
    onChange({ id: "manual", dep, arr, stdUtc: std, staUtc: new Date(Date.parse(std) + min * 60_000).toISOString(), deadhead: false });
  };
  return (
    <Card title={t("manual.title")}>
      <div className="grid gap-3 sm:grid-cols-4">
        <AirportInput label={t("manual.dep")} value={dep} onChange={(v) => setDep(v.toUpperCase())} />
        <AirportInput label={t("manual.arr")} value={arr} onChange={(v) => setArr(v.toUpperCase())} />
        <label className="text-xs font-semibold text-muted">{t("manual.std")}<input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="input mt-1 w-full" /></label>
        <label className="text-xs font-semibold text-muted">{t("manual.block")}<input value={block} onChange={(e) => setBlock(e.target.value)} className="input mt-1 w-full" placeholder="1:30" /></label>
      </div>
      <button type="button" onClick={go} className="btn-primary mt-3">{t("manual.go")}</button>
    </Card>
  );
}

function Rotation({ rotation }: { rotation: PrebriefRotation }) {
  const t = useTranslations("app.prebrief");
  const locale = useLocale();
  const airports = useAirports();
  const [legIdx, setLegIdx] = useState(0);
  const [focus, setFocus] = useState<string | null>(null);
  // the map zoomed on one airport (ICAO), or the whole rotation (null)
  const [zoomOn, setZoomOn] = useState<string | null>(null);
  const [mapData, setMapData] = useState<{ notams: MapNotam[]; alts: MapAirport[] }>({ notams: [], alts: [] });
  const a = rotation.analysis;
  const depTz = airports?.get(rotation.legs[0]!.dep)?.timezone;
  const plannedFdp = a?.fdpMin;
  const margin = a && a.maxFdpMin ? a.maxFdpMin - a.fdpMin : undefined;
  const leg = rotation.legs[Math.min(legIdx, rotation.legs.length - 1)]!;
  const zoom = useMemo(() => {
    const a = zoomOn ? airports?.get(zoomOn) : undefined;
    return a ? { lat: a.lat, lon: a.lon, radiusNm: AIRPORT_ZOOM_NM } : null;
  }, [zoomOn, airports]);

  const pos = (icao: string) => {
    const x = airports?.get(icao);
    return x ? { lat: x.lat, lon: x.lon } : undefined;
  };
  const mapLegs = useMemo(
    () =>
      rotation.legs
        .map((l) => {
          const d = airports?.get(l.dep);
          const r = airports?.get(l.arr);
          return d && r ? ([{ icao: l.dep, lat: d.lat, lon: d.lon, role: "dep" }, { icao: l.arr, lat: r.lat, lon: r.lon, role: "dest" }] as [MapAirport, MapAirport]) : null;
        })
        .filter((x): x is [MapAirport, MapAirport] => !!x),
    [rotation, airports],
  );
  const mapAirports = useMemo(() => {
    const seen = new Map<string, MapAirport>();
    for (const [d, r] of mapLegs) {
      if (!seen.has(d.icao)) seen.set(d.icao, d);
      if (!seen.has(r.icao) || seen.get(r.icao)!.role === "dep") seen.set(r.icao, r);
    }
    for (const x of mapData.alts) if (!seen.has(x.icao)) seen.set(x.icao, x);
    return [...seen.values()];
  }, [mapLegs, mapData.alts]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label={t("report")} value={z(rotation.reportUtc)} sub={`${local(rotation.reportUtc, depTz, locale)} ${t("localTime")}${rotation.reportKnown ? "" : ` · ${t("estimated")}`}`} />
        <Tile label={t("maxFdp")} value={a?.maxFdpMin ? formatDuration(a.maxFdpMin) : "—"} sub={plannedFdp != null ? t("planned", { v: formatDuration(plannedFdp) }) : undefined} />
        <Tile label={t("release")} value={z(rotation.releaseUtc)} sub={rotation.releaseKnown ? undefined : t("estimated")} />
        <Tile label={t("margin")} value={margin != null ? formatDuration(Math.abs(margin)) : "—"} sub={margin != null && margin < 0 ? t("over") : undefined} level={margin == null ? undefined : margin < 0 ? "error" : margin < 30 ? "caution" : "ok"} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          {rotation.legs.map((l, i) => (
            <LegCard
              key={l.id + i}
              leg={l}
              index={i}
              selected={i === legIdx}
              onSelect={() => (setLegIdx(i), setZoomOn(null))}
              onZoom={(icao) => {
                setLegIdx(i);
                setFocus(null);
                setZoomOn(icao);
              }}
              night={legNight(l, pos)}
              onMap={(notams, alts) => i === legIdx && setMapData({ notams, alts })}
              onFocus={(id) => {
                setLegIdx(i);
                setZoomOn(null);
                setFocus(id);
              }}
              focus={i === legIdx ? focus : null}
            />
          ))}
          <You rotation={rotation} />
        </div>
        <div className="min-w-0">
          <div className="space-y-2 lg:sticky lg:top-4">
            <p className="text-sm font-semibold text-ink">{t("mapTitle", { leg: `${leg.dep} → ${leg.arr}` })}</p>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => (setZoomOn(null), setFocus(null))} className={`rounded-lg border px-2 py-1 text-xs font-semibold ${zoomOn === null ? "border-accent bg-accent/10 text-accent" : "border-border text-muted hover:text-ink"}`}>{t("mapAll")}</button>
              {[leg.dep, leg.arr, ...mapData.alts.map((x) => x.icao)].filter((x, i, a) => a.indexOf(x) === i).map((icao) => (
                <button key={icao} type="button" onClick={() => (setZoomOn(icao), setFocus(null))} className={`rounded-lg border px-2 py-1 text-xs font-semibold ${zoomOn === icao ? "border-accent bg-accent/10 text-accent" : "border-border text-muted hover:text-ink"}`}>
                  {icao}
                </button>
              ))}
            </div>
            <NotamMap legs={mapLegs} airports={mapAirports} notams={mapData.notams} focus={focus} onSelect={(id) => setFocus((f) => (f === id ? null : id))} zoom={zoom} />
            <div className="flex flex-wrap gap-3 text-xs text-muted">
              {(["critical", "high", "normal"] as const).map((k) => (
                <span key={k} className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: IMPORTANCE_COLOR[k] }} />{t(`imp.${k}`)}</span>
              ))}
              <span>▲ {t("obstacle")}</span>
            </div>
            <p className="text-xs text-muted">{t("mapNote")}</p>
          </div>
        </div>
      </div>
      <p className="text-xs text-muted">{t("disclaimer")}</p>
    </div>
  );
}

function Tile({ label, value, sub, level }: { label: string; value: string; sub?: string; level?: "ok" | "caution" | "error" }) {
  const cls = level === "error" ? "border-warning/40 bg-warning/10" : level === "caution" ? "border-caution/40 bg-caution/10" : level === "ok" ? "border-success/40 bg-success/10" : "border-border bg-surface";
  return (
    <div className={`rounded-xl border px-3 py-2 ${cls}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="num text-xl font-bold text-ink">{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

// ------------------------------------------------------------------ leg

function LegCard({
  leg,
  index,
  selected,
  onSelect,
  night,
  onMap,
  onFocus,
  onZoom,
  focus,
}: {
  leg: PrebriefLeg;
  index: number;
  selected: boolean;
  onSelect: () => void;
  night: { takeoff: boolean; landing: boolean };
  onMap: (n: MapNotam[], alts: MapAirport[]) => void;
  onFocus: (id: string) => void;
  onZoom: (icao: string) => void;
  focus: string | null;
}) {
  const t = useTranslations("app.prebrief");
  const locale = useLocale();
  const airports = useAirports();
  const [chosen, setChosen] = useChosenAlternates(leg.arr);
  const [suggested, setSuggested] = useState<{ icao: string; distanceNm: number }[] | null>(null);
  const [adding, setAdding] = useState("");
  const [bulletin, setBulletin] = useState<Bulletin | null | undefined>(undefined);
  const [tick, setTick] = useState(0);
  const [wxCat, setWxCat] = useState<Record<string, string>>({});

  // alternates suggested from runway length and distance
  useEffect(() => {
    if (!airports) return;
    let alive = true;
    loadRunways().then((rw) => {
      if (!alive) return;
      const longest = (icao: string) => Math.max(0, ...(rw[icao] ?? []).map((r) => r[2]));
      const d = airports.get(leg.arr);
      if (!d) return setSuggested([]);
      const near = airports.list.filter((x) => Math.abs(x.lat - d.lat) < 4 && Math.abs(x.lon - d.lon) < 6 && (x.size ?? 0) >= 2);
      const sites: AlternateSite[] = near.map((x) => ({ icao: x.icao, name: x.name, lat: x.lat, lon: x.lon, size: x.size, runwayFt: longest(x.icao) }));
      setSuggested(suggestAlternates({ icao: d.icao, name: d.name, lat: d.lat, lon: d.lon, size: d.size, runwayFt: longest(d.icao) }, sites, { count: 4 }));
    });
    return () => {
      alive = false;
    };
  }, [airports, leg.arr]);

  const alts = chosen ?? (suggested ?? []).slice(0, 2).map((s) => s.icao);
  // NOTAMs wait for the suggestions only when the pilot has not chosen alternates yet
  const ready = chosen !== null || suggested !== null;
  const altKey = alts.join(",");

  // weather category of the alternates, for the chips
  useEffect(() => {
    const ids = [...new Set([...(suggested ?? []).map((s) => s.icao), ...alts])];
    if (!ids.length) return;
    fetchWeather(ids, { taf: false }).then((d) => {
      if (!d) return;
      setWxCat(Object.fromEntries(Object.entries(d.metars).map(([k, m]) => [k, m.category ?? ""])));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggested, altKey]);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    setBulletin(undefined);
    fetchNotams(leg, alts, tick > 0).then((b) => alive && setBulletin(b));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leg.dep, leg.arr, leg.stdUtc, altKey, tick, ready]);

  const split = useMemo(() => (bulletin ? legNotams(bulletin.notams, leg) : null), [bulletin, leg]);

  // what the map shows for this leg: relevant NOTAMs that have a place
  useEffect(() => {
    if (!selected) return;
    const list = split ? (["dep", "dest", "alt", "enroute", "other"] as NotamRole[]).flatMap((r) => split[r].relevant) : [];
    const notams: MapNotam[] = list
      .map((n) => ({ id: n.id, ref: n.ref, title: `${n.location} · ${n.text.slice(0, 90)}`, importance: notamImportance(n), geometry: notamGeometry(n) }))
      .filter((n) => n.geometry.shapes.length);
    const altPts: MapAirport[] = alts.map((icao) => airports?.get(icao)).filter((x): x is NonNullable<typeof x> => !!x).map((x) => ({ icao: x.icao, lat: x.lat, lon: x.lon, role: "alt" }));
    onMap(notams, altPts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, split, altKey, airports]);

  const toggleAlt = (icao: string) => setChosen(alts.includes(icao) ? alts.filter((x) => x !== icao) : [...alts, icao].slice(0, 4));
  const block = Math.round((Date.parse(leg.staUtc) - Date.parse(leg.stdUtc)) / 60_000);

  return (
    <Card className={selected ? "ring-2 ring-accent/40" : ""}>
      <button type="button" onClick={onSelect} className="flex w-full flex-wrap items-baseline justify-between gap-2 text-left">
        <span className="text-lg font-bold text-ink">{leg.dep} → {leg.arr}</span>
        <span className="num text-sm text-muted">
          {leg.flightNumber ? `${leg.flightNumber} · ` : ""}{z(leg.stdUtc)} → {z(leg.staUtc)} · {formatDuration(block)}
          {leg.deadhead ? ` · ${t("deadhead")}` : ""}
        </span>
      </button>
      {(night.takeoff || night.landing) && (
        <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-chart-2"><Moon size={12} /> {night.takeoff && night.landing ? t("nightBoth") : night.takeoff ? t("nightTakeoff") : t("nightLanding")}</p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="min-w-0 rounded-lg border border-border p-2.5">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{t("depWx", { icao: leg.dep })}</p>
          <WeatherBody icao={leg.dep} compact />
        </div>
        <div className="min-w-0 rounded-lg border border-border p-2.5">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{t("arrWx", { icao: leg.arr, at: z(leg.staUtc) })}</p>
          <WeatherBody icao={leg.arr} compact />
        </div>
      </div>

      <div className="mt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t("alternates")}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {[...new Set([...alts, ...(suggested ?? []).map((s) => s.icao)])].map((icao) => {
            const on = alts.includes(icao);
            const s = suggested?.find((x) => x.icao === icao);
            const cat = wxCat[icao];
            return (
              <button key={icao} type="button" onClick={() => toggleAlt(icao)} title={airports?.shortName(icao)} className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold ${on ? "border-violet-500/50 bg-violet-500/10 text-ink" : "border-border text-muted hover:text-ink"}`}>
                {cat && <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLOR[cat as keyof typeof CATEGORY_COLOR] ?? "#94a3b8" }} />}
                {icao}
                {s && <span className="font-normal text-muted">{s.distanceNm} NM</span>}
                {on && <X size={11} />}
              </button>
            );
          })}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = adding.trim().toUpperCase();
              if (/^[A-Z]{4}$/.test(v) && !alts.includes(v)) setChosen([...alts, v].slice(0, 4));
              setAdding("");
            }}
            className="inline-flex"
          >
            <input value={adding} onChange={(e) => setAdding(e.target.value.toUpperCase())} maxLength={4} placeholder={t("addAlt")} className="w-24 rounded-lg border border-border bg-transparent px-2 py-1 text-xs" />
          </form>
        </div>
        <p className="mt-1 text-xs text-muted">{t("altNote")}</p>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-ink">NOTAM</p>
          <button type="button" onClick={() => setTick((x) => x + 1)} className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink">
            <RefreshCw size={12} className={bulletin === undefined ? "animate-spin" : ""} /> {t("refresh")}
          </button>
        </div>
        {bulletin === undefined ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted"><Loader2 size={14} className="animate-spin" /> {t("notamLoading")}</p>
        ) : bulletin === null || !split ? (
          <p className="mt-2 text-sm text-muted">{t("notamUnavailable")}</p>
        ) : (
          <>
            {(["dep", "dest", "alt", "enroute", "other"] as NotamRole[]).map((r) =>
              split[r].relevant.length || split[r].other.length ? (
                <NotamGroup key={r} role={r} leg={leg} items={split[r]} bulletin={bulletin} focus={focus} onFocus={onFocus} onZoom={onZoom} />
              ) : null,
            )}
            <p className="mt-3 text-[11px] text-muted">
              {t("source", {
                source: bulletin.source,
                id: bulletin.pibUid ?? "—",
                at: bulletin.issued ? shortDate(bulletin.issued, locale) : shortDate(bulletin.fetchedAt, locale),
              })}
            </p>
          </>
        )}
      </div>
      <span className="sr-only">{index}</span>
    </Card>
  );
}

function NotamGroup({ role, leg, items, bulletin, focus, onFocus, onZoom }: { role: NotamRole; leg: PrebriefLeg; items: { relevant: Notam[]; other: Notam[] }; bulletin: Bulletin; focus: string | null; onFocus: (id: string) => void; onZoom: (icao: string) => void }) {
  const t = useTranslations("app.prebrief");
  const [open, setOpen] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const important = items.relevant.filter((n) => {
    const i = notamImportance(n);
    return i === "critical" || i === "high";
  });
  const placeList = role === "dep" ? [leg.dep] : role === "dest" ? [leg.arr] : role === "alt" ? bulletin.aerodromes.filter((a) => a.role === "alt").map((a) => a.icao) : [];
  const places = placeList.join(", ");
  // the important ones are open from the start; the rest behind a click
  const shown = open ? items.relevant : important.slice(0, 4);
  return (
    <div className="mt-3 border-t border-border pt-2">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="text-sm font-semibold text-ink">
          {t(`role.${role}`)} {places && <span className="text-muted">{places}</span>}
        </span>
        <span className="inline-flex items-center gap-1 text-xs text-muted">
          {t("count", { important: important.length, total: items.relevant.length })} {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>
      {placeList.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-2">
          {placeList.map((icao) => (
            <button key={icao} type="button" onClick={() => onZoom(icao)} className="inline-flex items-center gap-0.5 text-xs font-semibold text-accent">
              <MapPin size={12} /> {t("mapAirport", { icao })}
            </button>
          ))}
        </div>
      )}
      <div className="mt-1 space-y-2">
        {shown.map((n) => (
          <NotamItem key={n.id} n={n} focused={focus === n.id} onFocus={onFocus} />
        ))}
        {!open && items.relevant.length > shown.length && (
          <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-accent">{t("seeAll", { n: items.relevant.length })}</button>
        )}
        {open && items.other.length > 0 && (
          <>
            <button type="button" onClick={() => setShowOther((v) => !v)} className="text-xs font-semibold text-muted hover:text-ink">{t("otherTimes", { n: items.other.length })}</button>
            {showOther && items.other.map((n) => <NotamItem key={n.id} n={n} focused={focus === n.id} onFocus={onFocus} muted />)}
          </>
        )}
      </div>
    </div>
  );
}

function NotamItem({ n, focused, onFocus, muted }: { n: Notam; focused: boolean; onFocus: (id: string) => void; muted?: boolean }) {
  const t = useTranslations("app.prebrief");
  const locale = useLocale();
  const lang = (["fr", "en", "es", "de"].includes(locale) ? locale : "en") as Lang;
  const [original, setOriginal] = useState(false);
  const imp = notamImportance(n);
  const timing = notamTiming(n);
  const geo = useMemo(() => notamGeometry(n), [n]);
  const levels = notamLevels(n);
  const french = lang === "fr" && n.textFr && !original;
  const obstacles = geo.shapes.flatMap((s) => (s.kind === "point" && (s.point.heightFt || s.point.elevationFt) ? [s.point] : []));
  const state =
    timing.status === "upcoming"
      ? t("startsIn", { v: notamSpan(timing.startsInMin ?? 0, lang) })
      : timing.status === "expired"
        ? t("expired")
        : timing.permanent
          ? t("permanent")
          : t("endsIn", { v: notamSpan(timing.endsInMin ?? 0, lang) });
  return (
    <div id={`notam-${n.id}`} className={`rounded-lg border-l-4 bg-surface-2/60 px-2.5 py-2 ${focused ? "ring-2 ring-accent/50" : ""} ${muted ? "opacity-70" : ""}`} style={{ borderLeftColor: IMPORTANCE_COLOR[imp] }}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
        <span className="font-bold" style={{ color: IMPORTANCE_COLOR[imp] }}>{t(`imp.${imp}`)}</span>
        <span className="num font-semibold text-ink">{n.ref}</span>
        <span className="text-muted">{n.location}</span>
        {n.category && <span className="text-muted">· {t.has(`cat.${n.category}`) ? t(`cat.${n.category}` as "cat.obstacles") : n.category}</span>}
        {n.replaces && <span className="text-muted">· {t("replaces", { ref: n.replaces })}</span>}
        {geo.shapes.length > 0 && (
          <button type="button" onClick={() => onFocus(n.id)} className="ml-auto inline-flex items-center gap-0.5 font-semibold text-accent">
            <MapPin size={12} /> {geo.source === "qline" ? t("mapApprox") : t("map")}
          </button>
        )}
      </div>
      <p className="mt-1 text-xs">
        <span className={`font-semibold ${timing.status === "active" ? "text-ink" : "text-muted"}`}>{state}</span>
        <span className="num text-muted"> · {t("from")} {shortDate(n.start, locale)} {t("to")} {n.end ? `${shortDate(n.end, locale)}${n.estimated ? ` (${t("est")})` : ""}` : t("perm")}</span>
      </p>
      {n.schedule && <p className="text-xs text-muted">{t("schedule")} : <span className="text-ink">{notamScheduleText(n.schedule, lang)}</span></p>}
      {levels && <p className="num text-xs text-muted">{t("levels")} : <span className="text-ink">{levels}</span></p>}
      {obstacles.length > 0 && (
        <p className="text-xs text-muted">
          {obstacles.map((o, i) => (
            <span key={i} className="mr-2 inline-block">▲ {[o.heightFt ? t("agl", { v: o.heightFt }) : null, o.elevationFt ? t("amsl", { v: o.elevationFt }) : null].filter(Boolean).join(" · ")}</span>
          ))}
        </p>
      )}
      <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[11.5px] leading-snug text-ink">{french ? n.textFr : n.text}</pre>
      {lang === "fr" && n.textFr && (
        <button type="button" onClick={() => setOriginal((v) => !v)} className="mt-0.5 text-[11px] font-semibold text-muted hover:text-ink">{original ? t("showFrench") : t("showOriginal")}</button>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ you

function You({ rotation }: { rotation: PrebriefRotation }) {
  const t = useTranslations("app.prebrief");
  const flights = useFlights();
  const licenses = useTable("licenses");
  const day = rotation.legs[0]!.stdUtc.slice(0, 10);
  const type = rotation.legs.find((l) => !l.deadhead)?.aircraftTypeIcao;
  const rec = useMemo(() => (flights ? computeRecency(flights, day, type ? [type] : undefined) : undefined), [flights, day, type]);
  const expiring = (licenses ?? [])
    .filter((l) => l.validUntil)
    .map((l) => ({ l, days: Math.round((Date.parse(l.validUntil!) - Date.parse(day)) / 86_400_000) }))
    .filter((x) => x.days <= 45)
    .sort((a, b) => a.days - b.days);
  const rest = rotation.analysis?.restBeforeMin;
  const minRest = rotation.analysis?.minRestBeforeMin;
  return (
    <Card title={t("you.title")}>
      <ul className="space-y-1.5 text-sm">
        {rec && (
          <li>
            {rec.passengers.valid ? "✅" : "⚠️"} {t("you.recency", { n: rec.passengers.landings, type: type ?? t("you.anyType") })}
            {rec.passengers.validUntil ? <span className="text-muted"> · {t("you.until", { d: rec.passengers.validUntil })}</span> : null}
          </li>
        )}
        {rest != null && minRest != null && (
          <li>
            {rest >= minRest ? "✅" : "⚠️"} {t("you.rest", { v: formatDuration(rest), min: formatDuration(minRest) })}
          </li>
        )}
        {expiring.length === 0 ? (
          <li>✅ {t("you.docsOk")}</li>
        ) : (
          expiring.map(({ l, days }) => (
            <li key={l.id}>{days < 0 ? "⛔" : "⚠️"} {days < 0 ? t("you.docExpired", { name: l.code || l.kind }) : t("you.docExpires", { name: l.code || l.kind, n: days })}</li>
          ))
        )}
      </ul>
    </Card>
  );
}
