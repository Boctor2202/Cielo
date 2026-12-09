"use client";

import { AlertTriangle, Loader2, MapPin, Moon, Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  bodyClock,
  dutyFatigue,
  minuteLabel,
  computeRecency,
  formatDuration,
  legNight,
  legNotams,
  notamGeometry,
  notamImportance,
  notamLevels,
  notamScheduleText,
  notamSpan,
  notamSummary,
  notamTiming,
  notamTopic,
  notamWindow,
  sortNotams,
  suggestAlternates,
  upcomingRotations,
  type AlternateSite,
  type LegNotams,
  type Notam,
  type NotamBulletin,
  type NotamRole,
  type NotamTopic,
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
import { useFlights, useTable } from "@/lib/hooks";
import { useFtlSettings } from "@/lib/ftlSettings";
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
/** "09 avr. 16:22Z", with the year when it is not this year (a NOTAM can run from one year to the next) */
const shortDate = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", ...(iso.slice(0, 4) !== new Date().toISOString().slice(0, 4) ? { year: "numeric" } : {}), hour: "2-digit", minute: "2-digit", timeZone: "UTC", hourCycle: "h23" }).format(new Date(iso)) + "Z";
/** "8 avr.", with the year when it is not this year */
const untilLabel = (ms: number, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", ...(new Date(ms).getUTCFullYear() !== new Date().getUTCFullYear() ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(ms));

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
  const [manualOpen, setManualOpen] = useState(false);
  const rotation: PrebriefRotation | undefined = manual
    ? { id: "manual", reportUtc: new Date(Date.parse(manual.stdUtc) - settings.reportBeforeMin * 60_000).toISOString(), releaseUtc: new Date(Date.parse(manual.staUtc) + settings.releaseAfterMin * 60_000).toISOString(), reportKnown: false, releaseKnown: false, legs: [manual] }
    : rotations?.[pick];

  return (
    <div className="space-y-5">
      <PageTitle
        title={t("title")}
        subtitle={rotation ? `${dayLabel(rotation.legs[0]!.stdUtc, locale)} · ${[rotation.legs[0]!.aircraftReg, rotation.legs[0]!.aircraftTypeIcao].filter(Boolean).join(" · ")}${rotation.legs[0]!.aircraftReg || rotation.legs[0]!.aircraftTypeIcao ? " · " : ""}${t("legs", { n: rotation.legs.length })}` : t("subtitle")}
      />

      <p className="-mt-2 flex items-start gap-1.5 text-xs text-muted">
        <AlertTriangle size={13} className="mt-px shrink-0 text-caution" />
        <span>{t("warning")}</span>
      </p>

      {/* the coming rotations on one row (it scrolls on a phone), then « prepare a leg by hand »; its form goes under the row */}
      <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
        {rotations && rotations.length > 1 && !manual &&
          rotations.map((r, i) => (
            <button key={r.id} type="button" onClick={() => setPick(i)} className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-semibold ${i === pick ? "border-accent bg-accent/10 text-accent" : "border-border text-muted hover:text-ink"}`}>
              {new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(r.legs[0]!.stdUtc))} · {r.legs.map((l) => l.dep).concat(r.legs[r.legs.length - 1]!.arr).join("–")}
            </button>
          ))}
        <ManualLeg value={manual} onChange={(l) => setManual(l)} hasRoster={!!rotations?.length} open={manualOpen} setOpen={setManualOpen} />
      </div>
      <ManualLeg form value={manual} onChange={(l) => setManual(l)} hasRoster={!!rotations?.length} open={manualOpen} setOpen={setManualOpen} />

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

/** « Prepare a leg by hand »: its button sits in the rotations row; with `form`, the form under that row */
function ManualLeg({ value, onChange, hasRoster, open, setOpen, form }: { value: PrebriefLeg | null; onChange: (l: PrebriefLeg | null) => void; hasRoster: boolean; open: boolean; setOpen: (o: boolean) => void; form?: boolean }) {
  const t = useTranslations("app.prebrief");
  const [dep, setDep] = useState("");
  const [arr, setArr] = useState("");
  const [when, setWhen] = useState(() => new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 16));
  const [block, setBlock] = useState("1:30");
  if (form && (value || !open)) return null;
  if (!form && value)
    return (
      <button type="button" onClick={() => onChange(null)} className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2 text-sm font-semibold text-accent">
        <X size={14} /> {hasRoster ? t("manual.back") : t("manual.clear")}
      </button>
    );
  if (!form)
    return open ? null : (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2 text-sm font-semibold text-accent">
        <Plus size={14} /> {t("manual.open")}
      </button>
    );
  const go = () => {
    const [h, m] = block.split(":").map(Number);
    const min = (h || 0) * 60 + (m || 0) || 90;
    const std = new Date(`${when}:00Z`).toISOString();
    if (!/^[A-Z]{4}$/.test(dep) || !/^[A-Z]{4}$/.test(arr)) return;
    setOpen(false);
    onChange({ id: "manual", dep, arr, stdUtc: std, staUtc: new Date(Date.parse(std) + min * 60_000).toISOString(), deadhead: false });
  };
  return (
    <Card title={t("manual.title")} action={<button type="button" onClick={() => setOpen(false)} aria-label={t("manual.clear")} className="text-muted hover:text-ink"><X size={16} /></button>}>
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

// ------------------------------------------------------------------ data of a leg

interface LegData {
  alts: string[];
  suggested: { icao: string; distanceNm: number }[] | null;
  wxCat: Record<string, string>;
  bulletin: Bulletin | null | undefined;
  split: Record<NotamRole, LegNotams> | null;
  setAlts: (list: string[]) => void;
  refresh: () => void;
}

const ROLES: NotamRole[] = ["dep", "dest", "alt", "enroute"];
const RANK = { critical: 0, high: 1, normal: 2, low: 3 } as const;

/** Loads what a leg needs (alternates, NOTAMs) and hands it to the page; draws nothing. */
function LegLoader({ leg, onData }: { leg: PrebriefLeg; onData: (d: LegData) => void }) {
  const airports = useAirports();
  const [chosen, setChosen] = useChosenAlternates(leg.arr);
  const [suggested, setSuggested] = useState<{ icao: string; distanceNm: number }[] | null>(null);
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

  const alts = useMemo(() => chosen ?? (suggested ?? []).slice(0, 2).map((s) => s.icao), [chosen, suggested]);
  // NOTAMs wait for the suggestions only when the pilot has not chosen alternates yet
  const ready = chosen !== null || suggested !== null;
  const altKey = alts.join(",");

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
  useEffect(() => {
    onData({ alts, suggested, wxCat, bulletin, split, setAlts: (l) => setChosen(l.slice(0, 4)), refresh: () => setTick((x) => x + 1) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [altKey, suggested, wxCat, bulletin, split]);
  return null;
}

/** When a NOTAM bites, for this leg: all along the window, or only part of it. */
function whenFor(n: Notam, leg: PrebriefLeg, t: ReturnType<typeof useTranslations>, locale: string): { label: string; strong: boolean } {
  const [from, to] = notamWindow(n.role, leg);
  const s = Date.parse(n.start);
  const e = n.end ? Date.parse(n.end) : Infinity;
  if (s <= Date.parse(from) && e >= Date.parse(to)) {
    if (e === Infinity) return { label: t("when.perm"), strong: false };
    return { label: t("when.until", { d: untilLabel(e, locale) }), strong: false };
  }
  const at = n.role === "dep" ? t("when.dep") : n.role === "dest" ? t("when.dest") : n.role === "alt" ? t("when.alt") : t("when.enroute");
  return { label: `${at} · ${z(n.start)} → ${e === Infinity ? "…" : z(new Date(e).toISOString())}`, strong: true };
}

// ------------------------------------------------------------------ sleep

/** The report time for the body, and the link to the sleep advice. */
function SleepLine({ rotation }: { rotation: PrebriefRotation }) {
  const t = useTranslations("app.sleep");
  const roster = useTable("roster_events");
  const settings = useFtlSettings();
  const airports = useAirports();
  const opts = useMemo(() => ({ settings, timezoneOf: (icao: string) => airports?.get(icao)?.timezone }), [settings, airports]);
  const f = useMemo(() => (roster ? dutyFatigue(roster, rotation.reportUtc, rotation.releaseUtc, opts) : undefined), [roster, rotation, opts]);
  const shift = useMemo(() => (roster ? bodyClock(roster, rotation.reportUtc, opts).shiftMin : 0), [roster, rotation, opts]);
  if (!f) return null;
  const a = Math.abs(shift);
  const notes = [f.earlyStart ? t("prebriefEarly") : f.inWocl ? t("prebriefWocl") : null, a >= 60 ? t("prebriefShift", { shift: `${shift >= 0 ? "+" : "−"}${Math.floor(a / 60)} h${a % 60 ? ` ${String(a % 60).padStart(2, "0")}` : ""}` }) : null].filter(Boolean);
  const tone = f.earlyStart || f.inWocl ? "border-caution/40 bg-caution/10" : "border-border bg-surface-2/60";
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3.5 py-2.5 text-sm ${tone}`}>
      <Moon size={15} className="shrink-0 text-[#6E5BEA]" />
      <span className="text-ink">
        {t("prebriefLine", { time: minuteLabel(f.reportBodyMin) })}
        {notes.length ? <span className="text-muted"> · {notes.join(" · ")}</span> : null}
      </span>
      <Link href="/app/sommeil" className="ml-auto text-xs font-semibold text-accent hover:underline">{t("prebriefLink")} →</Link>
    </div>
  );
}

// ------------------------------------------------------------------ rotation

function Rotation({ rotation }: { rotation: PrebriefRotation }) {
  const t = useTranslations("app.prebrief");
  const locale = useLocale();
  const lang = (["fr", "en", "es", "de"].includes(locale) ? locale : "en") as Lang;
  const airports = useAirports();
  const [legIdx, setLegIdx] = useState(0);
  const [data, setData] = useState<Record<number, LegData>>({});
  const [focus, setFocus] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState<NotamRole>("dep");
  // the map zoomed on one airport (ICAO), or the whole leg (null)
  const [zoomOn, setZoomOn] = useState<string | null>(null);
  const a = rotation.analysis;
  const depTz = airports?.get(rotation.legs[0]!.dep)?.timezone;
  const margin = a && a.maxFdpMin ? a.maxFdpMin - a.fdpMin : undefined;
  const leg = rotation.legs[Math.min(legIdx, rotation.legs.length - 1)]!;
  const d = data[legIdx];
  const zoom = useMemo(() => {
    const x = zoomOn ? airports?.get(zoomOn) : undefined;
    return x ? { lat: x.lat, lon: x.lon, radiusNm: AIRPORT_ZOOM_NM } : null;
  }, [zoomOn, airports]);
  const pos = (icao: string) => {
    const x = airports?.get(icao);
    return x ? { lat: x.lat, lon: x.lon } : undefined;
  };
  const night = legNight(leg, pos);

  const counts = (x?: LegData) => {
    const rel = x?.split ? ROLES.flatMap((r) => x.split![r].relevant) : [];
    const imp = rel.map((n) => notamImportance(n));
    return { critical: imp.filter((i) => i === "critical").length, high: imp.filter((i) => i === "high").length };
  };

  // the map: the leg, its alternates and the NOTAMs in force that have a place
  const mapLegs = useMemo(() => {
    const dd = airports?.get(leg.dep);
    const r = airports?.get(leg.arr);
    return dd && r ? [[{ icao: leg.dep, lat: dd.lat, lon: dd.lon, role: "dep" }, { icao: leg.arr, lat: r.lat, lon: r.lon, role: "dest" }] as [MapAirport, MapAirport]] : [];
  }, [leg, airports]);
  const mapAirports = useMemo(() => {
    const list: MapAirport[] = mapLegs.flat();
    for (const icao of d?.alts ?? []) {
      const x = airports?.get(icao);
      if (x && !list.some((y) => y.icao === icao)) list.push({ icao, lat: x.lat, lon: x.lon, role: "alt" });
    }
    return list;
  }, [mapLegs, d?.alts, airports]);
  const mapNotams = useMemo<MapNotam[]>(
    () =>
      (d?.split ? ROLES.flatMap((r) => d.split![r].relevant) : [])
        .map((n) => ({ id: n.id, ref: n.ref, title: `${n.location} · ${notamSummary(n, lang)}`, importance: notamImportance(n), geometry: notamGeometry(n) }))
        .filter((n) => n.geometry.shapes.length),
    [d?.split, lang],
  );

  // the most important NOTAMs in force during the leg, all places together
  const must = useMemo(() => {
    if (!d?.split) return [];
    return ROLES.flatMap((r) => d.split![r].relevant)
      .map((n) => ({ n, imp: notamImportance(n) }))
      .filter((x) => x.imp === "critical" || (x.imp === "high" && x.n.role !== "enroute"))
      .sort((x, y) => RANK[x.imp] - RANK[y.imp] || ROLES.indexOf(x.n.role) - ROLES.indexOf(y.n.role))
      .slice(0, 3);
  }, [d?.split]);

  /** show a NOTAM in the list: its tab, open, scrolled to */
  const reveal = (n: Notam) => {
    setTab(n.role === "other" ? "enroute" : n.role);
    setOpen(n.id);
    setTimeout(() => document.getElementById(`notam-${n.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };
  const byId = (id: string) => (d?.split ? ROLES.flatMap((r) => [...d.split![r].relevant, ...d.split![r].other]).find((n) => n.id === id) : undefined);

  return (
    <div className="space-y-4">
      {rotation.legs.map((l, i) => (
        <LegLoader key={l.id + i} leg={l} onData={(x) => setData((m) => ({ ...m, [i]: x }))} />
      ))}

      {/* the legs as a strip */}
      <div className="flex overflow-x-auto rounded-2xl border border-border bg-surface">
        {rotation.legs.map((l, i) => {
          const c = counts(data[i]);
          const on = i === legIdx;
          return (
            <button
              key={l.id + i}
              type="button"
              onClick={() => (setLegIdx(i), setZoomOn(null), setFocus(null), setOpen(null))}
              className={`relative min-w-[200px] flex-1 border-r border-border px-4 py-3 text-left last:border-r-0 ${on ? "bg-accent/10 shadow-[inset_0_-3px_0_var(--accent)]" : "hover:bg-surface-2"}`}
            >
              <span className="block text-[17px] font-bold tracking-tight text-ink">
                {l.dep} <span className="font-normal text-muted">→</span> {l.arr}
              </span>
              <span className="num block text-xs text-muted">
                {l.flightNumber ? `${l.flightNumber} · ` : ""}{z(l.stdUtc)} → {z(l.staUtc)} · {formatDuration(Math.round((Date.parse(l.staUtc) - Date.parse(l.stdUtc)) / 60_000))}
                {l.deadhead ? ` · ${t("deadhead")}` : ""}
              </span>
              <span className="absolute right-3 top-3 flex gap-1">
                {data[i]?.bulletin === undefined ? (
                  <Loader2 size={12} className="animate-spin text-muted" />
                ) : (
                  <>
                    {c.critical > 0 && <span className="rounded-full bg-warning/15 px-1.5 text-[11px] font-bold text-warning" title={t("imp.critical")}>{c.critical}</span>}
                    {c.high > 0 && <span className="rounded-full bg-caution/15 px-1.5 text-[11px] font-bold text-caution" title={t("imp.high")}>{c.high}</span>}
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* the duty: times and limits, then how the pilot stands (body clock, recency, rest, documents) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label={t("report")} value={z(rotation.reportUtc)} sub={`${local(rotation.reportUtc, depTz, locale)} ${t("localTime")}${rotation.reportKnown ? "" : ` · ${t("estimated")}`}`} />
        <Tile label={t("maxFdp")} value={a?.maxFdpMin ? formatDuration(a.maxFdpMin) : "—"} sub={a?.fdpMin != null ? t("planned", { v: formatDuration(a.fdpMin) }) : undefined} />
        <Tile label={t("release")} value={z(rotation.releaseUtc)} sub={rotation.releaseKnown ? undefined : t("estimated")} />
        <Tile label={t("margin")} value={margin != null ? formatDuration(Math.abs(margin)) : "—"} sub={margin != null && margin < 0 ? t("over") : undefined} level={margin == null ? undefined : margin < 0 ? "error" : margin < 30 ? "caution" : "ok"} />
      </div>
      <You rotation={rotation} />

      {/* the briefing: key points, weather and NOTAMs on the left, the map beside them (right under the key points on a phone) */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <div className="min-w-0 lg:col-start-1">
        {/* to remember */}
        <Card
          title={
            <span>
              {t("mustTitle", { leg: `${leg.dep} → ${leg.arr}` })} <span className="font-normal text-muted">· {t("mustSub")}</span>
            </span>
          }
          action={
            <button type="button" onClick={() => d?.refresh()} className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-ink">
              <RefreshCw size={12} className={d?.bulletin === undefined ? "animate-spin" : ""} /> {t("refresh")}
            </button>
          }
        >
          {!d || d.bulletin === undefined ? (
            <p className="flex items-center gap-2 text-sm text-muted"><Loader2 size={14} className="animate-spin" /> {t("notamLoading")}</p>
          ) : d.bulletin === null ? (
            <p className="text-sm text-muted">{t("notamUnavailable")}</p>
          ) : must.length === 0 ? (
            <p className="text-sm text-muted">{t("mustNone")}</p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {must.map(({ n, imp }) => {
                const w = whenFor(n, leg, t, locale);
                return (
                  <button key={n.id} type="button" onClick={() => (reveal(n), notamGeometry(n).shapes.length && setFocus(n.id))} className={`rounded-xl border p-3 text-left transition hover:shadow-md ${imp === "critical" ? "border-warning/30 bg-warning/5" : "border-caution/30 bg-caution/5"}`}>
                    <span className={`flex justify-between gap-2 text-[11px] font-bold uppercase tracking-wide ${imp === "critical" ? "text-warning" : "text-caution"}`}>
                      <span>{t(`imp.${imp}`)} · {n.location.slice(0, 4)} {t(`roleShort.${n.role}`)}</span>
                      <span className="num normal-case">{n.ref}</span>
                    </span>
                    <span className="mt-1 block text-[15px] font-semibold leading-snug text-ink">{notamSummary(n, lang)}</span>
                    <span className="mt-1.5 inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-bold" style={w.strong ? { background: "var(--text)", color: "var(--surface)" } : undefined}>
                      <span className={w.strong ? "" : "rounded-md bg-surface-2 px-1.5 text-muted"}>{w.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
        </div>
        <div className="min-w-0 self-start lg:sticky lg:top-4 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <div className="card space-y-0 overflow-hidden">
            <div className="flex flex-wrap gap-1.5 border-b border-border px-3 py-2.5">
              <button type="button" onClick={() => (setZoomOn(null), setFocus(null))} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${zoomOn === null ? "border-accent bg-accent text-white" : "border-border text-muted hover:text-ink"}`}>{t("mapAll")}</button>
              {[leg.dep, leg.arr, ...(d?.alts ?? [])].filter((x, i, arr) => arr.indexOf(x) === i).map((icao) => (
                <button key={icao} type="button" onClick={() => (setZoomOn(icao), setFocus(null))} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${zoomOn === icao ? "border-accent bg-accent text-white" : "border-border text-muted hover:text-ink"}`}>
                  {icao}
                </button>
              ))}
            </div>
            <NotamMap
              legs={mapLegs}
              airports={mapAirports}
              notams={mapNotams}
              focus={focus}
              onSelect={(id) => {
                setFocus((f) => (f === id ? null : id));
                const n = byId(id);
                if (n && focus !== id) reveal(n);
              }}
              zoom={zoom}
            />
            <div className="flex flex-wrap gap-3 px-3 py-2.5 text-xs text-muted">
              {(["critical", "high", "normal"] as const).map((k) => (
                <span key={k} className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: IMPORTANCE_COLOR[k] }} />{t(`imp.${k}`)}</span>
              ))}
              <span>▲ {t("obstacle")}</span>
              <span>{t("mapSelected")}</span>
            </div>
            <p className="px-3 pb-3 text-[11px] text-muted">{t("mapNote")}</p>
          </div>
        </div>
        <div className="min-w-0 lg:col-start-1">
        {/* weather and alternates, compact */}
        <Card>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{t("depWx", { icao: leg.dep })}</p>
              <WeatherBody icao={leg.dep} compact />
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{t("arrWx", { icao: leg.arr, at: z(leg.staUtc) })}</p>
              <WeatherBody icao={leg.arr} compact />
            </div>
            <div className="min-w-0 border-t border-border pt-3 sm:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t("alternates")}</p>
              {d && <Alternates data={d} />}
              {(night.takeoff || night.landing) && (
                <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-chart-2"><Moon size={12} /> {night.takeoff && night.landing ? t("nightBoth") : night.takeoff ? t("nightTakeoff") : t("nightLanding")}</p>
              )}
            </div>
          </div>
        </Card>
        </div>
        <div className="min-w-0 lg:col-start-1">
          {d?.split && d.bulletin ? (
            <NotamPanel
              leg={leg}
              split={d.split}
              bulletin={d.bulletin}
              tab={tab}
              onTab={setTab}
              open={open}
              onOpen={setOpen}
              focus={focus}
              onFocus={(id) => (setZoomOn(null), setFocus(id))}
            />
          ) : (
            <Card>
              <p className="flex items-center gap-2 text-sm text-muted">
                {d?.bulletin === null ? t("notamUnavailable") : <><Loader2 size={14} className="animate-spin" /> {t("notamLoading")}</>}
              </p>
            </Card>
          )}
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

function Alternates({ data }: { data: LegData }) {
  const t = useTranslations("app.prebrief");
  const airports = useAirports();
  const [adding, setAdding] = useState("");
  const { alts, suggested, wxCat } = data;
  const toggle = (icao: string) => data.setAlts(alts.includes(icao) ? alts.filter((x) => x !== icao) : [...alts, icao]);
  return (
    <>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {[...new Set([...alts, ...(suggested ?? []).map((s) => s.icao)])].map((icao) => {
          const on = alts.includes(icao);
          const s = suggested?.find((x) => x.icao === icao);
          const cat = wxCat[icao];
          return (
            <button key={icao} type="button" onClick={() => toggle(icao)} title={airports?.shortName(icao)} className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold ${on ? "border-violet-500/50 bg-violet-500/10 text-ink" : "border-border text-muted hover:text-ink"}`}>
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
            if (/^[A-Z]{4}$/.test(v) && !alts.includes(v)) data.setAlts([...alts, v]);
            setAdding("");
          }}
          className="inline-flex"
        >
          <input value={adding} onChange={(e) => setAdding(e.target.value.toUpperCase())} maxLength={4} placeholder={t("addAlt")} className="w-24 rounded-lg border border-border bg-transparent px-2 py-1 text-xs" />
        </form>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-muted">{t("altNote")}</p>
    </>
  );
}

// ------------------------------------------------------------------ NOTAM list

const TOPICS: NotamTopic[] = ["runway", "approach", "procedure", "movement", "obstacle", "airspace", "other"];

function NotamPanel({
  leg,
  split,
  bulletin,
  tab,
  onTab,
  open,
  onOpen,
  focus,
  onFocus,
}: {
  leg: PrebriefLeg;
  split: Record<NotamRole, LegNotams>;
  bulletin: Bulletin;
  tab: NotamRole;
  onTab: (r: NotamRole) => void;
  open: string | null;
  onOpen: (id: string | null) => void;
  focus: string | null;
  onFocus: (id: string) => void;
}) {
  const t = useTranslations("app.prebrief");
  const locale = useLocale();
  const lang = (["fr", "en", "es", "de"].includes(locale) ? locale : "en") as Lang;
  const [scope, setScope] = useState<"leg" | "all">("leg");
  const [topic, setTopic] = useState<NotamTopic | null>(null);
  const [q, setQ] = useState("");
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [tab, scope, topic]);

  const roleList = (r: NotamRole) => (r === "enroute" ? [...split.enroute.relevant, ...split.other.relevant] : split[r].relevant);
  const roleOther = (r: NotamRole) => (r === "enroute" ? [...split.enroute.other, ...split.other.other] : split[r].other);
  const base = scope === "leg" ? roleList(tab) : [...roleList(tab), ...roleOther(tab)];
  const needle = q.trim().toUpperCase();
  const list = sortNotams(
    base.filter((n) => (!topic || notamTopic(n) === topic) && (!needle || `${n.ref} ${n.text} ${n.textFr ?? ""} ${notamSummary(n, lang)}`.toUpperCase().includes(needle))),
  );
  const outside = new Set(roleOther(tab).map((n) => n.id));
  const groups = (["critical", "high", "normal", "low"] as const).map((imp) => ({ imp, items: list.filter((n) => notamImportance(n) === imp) }));
  const hidden = groups.filter((g) => g.imp === "normal" || g.imp === "low").reduce((s, g) => s + g.items.length, 0);
  const topicsHere = TOPICS.filter((tp) => base.some((n) => notamTopic(n) === tp));
  const places = (r: NotamRole) => (r === "dep" ? leg.dep : r === "dest" ? leg.arr : r === "alt" ? bulletin.aerodromes.filter((a) => a.role === "alt").map((a) => a.icao).join(" ") : "");

  return (
    <section className="card overflow-hidden">
      <div className="flex gap-1 overflow-x-auto border-b border-border px-2 pt-2">
        {ROLES.map((r) => (
          <button key={r} type="button" onClick={() => onTab(r)} className={`flex shrink-0 items-center gap-1.5 rounded-t-lg px-3 py-2 text-sm font-semibold ${tab === r ? "text-ink shadow-[inset_0_-2px_0_var(--accent)]" : "text-muted hover:text-ink"}`}>
            {t(`role.${r}`)} {places(r) && <span className="font-normal">{places(r)}</span>}
            <span className="rounded-full bg-surface-2 px-1.5 text-[11px] text-ink">{roleList(r).length}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-2.5">
        {(["leg", "all"] as const).map((s) => (
          <button key={s} type="button" onClick={() => setScope(s)} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${scope === s ? "border-accent bg-accent text-white" : "border-border text-muted hover:text-ink"}`}>{t(`scope.${s}`)}</button>
        ))}
        <span className="mx-1 h-4 w-px bg-border" />
        {topicsHere.map((tp) => (
          <button key={tp} type="button" onClick={() => setTopic(topic === tp ? null : tp)} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${topic === tp ? "border-accent bg-accent/10 text-accent" : "border-border text-muted hover:text-ink"}`}>{t(`topic.${tp}`)}</button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className="ml-auto w-44 rounded-lg border border-border bg-transparent px-2.5 py-1 text-xs" />
      </div>

      {list.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted">{needle || topic ? t("noMatch") : t("noneHere")}</p>
      ) : (
        groups.map(({ imp, items }) =>
          items.length === 0 || ((imp === "normal" || imp === "low") && !more) ? null : (
            <div key={imp}>
              <p className="flex justify-between px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wide text-muted">
                <span>{t(`imp.${imp}`)}</span>
                <span>{items.length}</span>
              </p>
              {items.map((n) => (
                <NotamRow key={n.id} n={n} leg={leg} open={open === n.id} onToggle={() => onOpen(open === n.id ? null : n.id)} focused={focus === n.id} onFocus={onFocus} outside={outside.has(n.id)} />
              ))}
            </div>
          ),
        )
      )}
      {hidden > 0 && (
        <button type="button" onClick={() => setMore((v) => !v)} className="block w-full border-t border-border px-4 py-2.5 text-left text-xs font-semibold text-accent">
          {more ? t("lessNotams") : t("moreNotams", { normal: groups[2]!.items.length, low: groups[3]!.items.length })}
        </button>
      )}
      {scope === "leg" && roleOther(tab).length > 0 && (
        <button type="button" onClick={() => setScope("all")} className="block w-full border-t border-border px-4 py-2.5 text-left text-xs font-semibold text-muted hover:text-ink">
          {t("otherTimes", { n: roleOther(tab).length })}
        </button>
      )}
      <p className="border-t border-border px-4 py-2.5 text-[11px] text-muted">
        {t("source", { source: bulletin.source, id: bulletin.pibUid ?? "—", at: bulletin.issued ? shortDate(bulletin.issued, locale) : shortDate(bulletin.fetchedAt, locale) })}
      </p>
    </section>
  );
}

function NotamRow({ n, leg, open, onToggle, focused, onFocus, outside }: { n: Notam; leg: PrebriefLeg; open: boolean; onToggle: () => void; focused: boolean; onFocus: (id: string) => void; outside: boolean }) {
  const t = useTranslations("app.prebrief");
  const locale = useLocale();
  const lang = (["fr", "en", "es", "de"].includes(locale) ? locale : "en") as Lang;
  const [original, setOriginal] = useState(false);
  const [copied, setCopied] = useState(false);
  const imp = notamImportance(n);
  const timing = notamTiming(n);
  const geo = useMemo(() => notamGeometry(n), [n]);
  const levels = notamLevels(n);
  const w = whenFor(n, leg, t, locale);
  const french = lang === "fr" && n.textFr && !original;
  const state =
    timing.status === "upcoming"
      ? t("startsIn", { v: notamSpan(timing.startsInMin ?? 0, lang) })
      : timing.status === "expired"
        ? t("expired")
        : timing.permanent
          ? t("permanent")
          : t("endsIn", { v: notamSpan(timing.endsInMin ?? 0, lang) });
  const onMap = geo.shapes.length > 0;
  return (
    <div id={`notam-${n.id}`} className={`grid grid-cols-[4px_minmax(0,1fr)] gap-3 border-t border-border/60 pr-4 ${open || focused ? "bg-accent/5" : ""} ${outside ? "opacity-70" : ""}`}>
      <span className="my-2 rounded-r" style={{ background: IMPORTANCE_COLOR[imp] }} />
      <div className="min-w-0 py-2.5">
        <button type="button" onClick={() => (onToggle(), !open && onMap && onFocus(n.id))} className="block w-full text-left">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            <span className="num font-bold text-ink">{n.ref}</span>
            <span className="rounded-md bg-surface-2 px-1.5 py-px text-[10.5px] font-bold text-muted">{t(`topic.${notamTopic(n)}`)}</span>
            <span>{n.location}</span>
            <span className="ml-auto flex items-center gap-2">
              {onMap && <span className="inline-flex items-center gap-0.5 font-semibold text-accent"><MapPin size={11} /> {geo.source === "qline" ? t("mapApprox") : t("map")}</span>}
              <span className={`rounded-md px-1.5 py-px text-[11px] font-bold ${w.strong ? "bg-accent text-white" : "bg-surface-2 text-muted"}`}>{w.label}</span>
            </span>
          </span>
          <span className="mt-0.5 block text-[14.5px] font-semibold leading-snug text-ink">{notamSummary(n, lang)}</span>
          <span className="mt-0.5 block text-xs text-muted">
            <span className={timing.status === "active" ? "font-semibold text-ink" : ""}>{state}</span>
            {levels ? ` · ${levels}` : ""}
            {n.schedule ? ` · ${notamScheduleText(n.schedule, lang)}` : ""}
          </span>
        </button>
        {open && (
          <div className="mt-2 rounded-xl border border-border bg-surface-2/60 p-3">
            <Timeline n={n} leg={leg} />
            <p className="num mt-2 text-xs text-muted">
              {t("from")} {shortDate(n.start, locale)} {t("to")} {n.end ? `${shortDate(n.end, locale)}${n.estimated ? ` (${t("est")})` : ""}` : t("perm")}
              {n.replaces ? ` · ${t("replaces", { ref: n.replaces })}` : ""}
            </p>
            <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-[11.5px] leading-snug text-ink">{french ? n.textFr : n.text}</pre>
            <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
              {onMap && <button type="button" onClick={() => onFocus(n.id)} className="text-accent">{t("showOnMap")}</button>}
              {lang === "fr" && n.textFr && <button type="button" onClick={() => setOriginal((v) => !v)} className="text-accent">{original ? t("showFrench") : t("showOriginal")}</button>}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`${n.ref} ${n.location}\n${n.text}`).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)));
                }}
                className="text-accent"
              >
                {copied ? t("copied") : t("copy")}
              </button>
              <button type="button" onClick={onToggle} className="text-muted hover:text-ink">{t("hide")}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** The NOTAM's validity against the leg: 12 hours either side of the leg's window. */
/**
 * Where the NOTAM starts or ends against the leg, when it covers only part of it (a NOTAM in force over the
 * whole leg needs no picture: its chip says until when).
 */
function Timeline({ n, leg }: { n: Notam; leg: PrebriefLeg }) {
  const t = useTranslations("app.prebrief");
  const [from, to] = notamWindow(n.role, leg);
  const f = Date.parse(from);
  const g = Date.parse(to);
  const s = Date.parse(n.start);
  const e = n.end ? Date.parse(n.end) : Infinity;
  if (s <= f && e >= g) return null;
  const a = Math.min(f, s) - 3 * 3600_000;
  const b = Math.max(g, Number.isFinite(e) ? e : g) + 3 * 3600_000;
  const span = b - a;
  // too long to read on one bar: no picture, the dates say it
  if (span > 4 * 86_400_000) return null;
  const pct = (ms: number) => `${Math.max(0, Math.min(100, ((ms - a) / span) * 100))}%`;
  const hm = (ms: number) => `${new Date(ms).toISOString().slice(11, 16)}Z`;
  const label = n.role === "dep" ? t("when.dep") : n.role === "dest" ? t("when.dest") : n.role === "alt" ? t("when.alt") : t("when.enroute");
  return (
    <div>
      <div className="relative h-4 overflow-hidden rounded-md bg-surface">
        <span className="absolute inset-y-0 bg-caution/45" style={{ left: pct(s), width: `calc(${pct(Math.min(e, b))} - ${pct(s)})` }} />
        <span className="absolute inset-y-0 rounded-sm border-2 border-accent" style={{ left: pct(f), width: `max(6px, calc(${pct(g)} - ${pct(f)}))` }} />
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-caution/60" /> NOTAM {hm(s)} → {Number.isFinite(e) ? hm(e) : "…"}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-[3px] border-2 border-accent" /> {label} {hm(f)} → {hm(g)}</span>
      </div>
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
      <SleepLine rotation={rotation} />
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm md:grid-cols-2">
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
