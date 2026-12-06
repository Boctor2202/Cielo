import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Switch, TextInput, View } from "react-native";
import MapView, { Circle, Marker, Polygon, Polyline } from "react-native-maps";
import Ionicons from "@expo/vector-icons/Ionicons";
import Storage from "expo-sqlite/kv-store";
import {
  computeRecency,
  formatDuration,
  geometryBounds,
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
  type Notam,
  type NotamBulletin,
  type NotamImportance,
  type NotamRole,
  type PrebriefLeg,
  type PrebriefRotation,
} from "@cielo/core";
import { Card, Chip, Row, Screen, Txt } from "../../src/components/ui";
import { Requires } from "../../src/components/Access";
import { AirportWeather } from "../../src/components/Weather";
import { airports, lookupAirport } from "../../src/airports";
import { API_URL, api } from "../../src/api";
import { useApp } from "../../src/state";
import { useFtlSettings } from "../../src/ftlSettings";
import { ensureNotificationPermission } from "../../src/notifications";
import { prebriefRemindersOn, schedulePrebriefReminders, setPrebriefRemindersOn } from "../../src/prebriefReminders";
import type { I18nKey } from "../../src/i18n";
import { glass, mono, space, useTheme } from "../../src/theme";

type Bulletin = NotamBulletin & { source: string; fetchedAt: string };
type Lang = "fr" | "en" | "es" | "de";

const IMP_COLOR: Record<NotamImportance, string> = { critical: "#dc2626", high: "#ea580c", normal: "#2563eb", low: "#64748b" };
const ROLE_COLOR = { dep: "#16a34a", dest: "#0e2a47", alt: "#7c3aed" } as const;
const z = (iso: string) => `${iso.slice(11, 16)}Z`;
const short = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC", hourCycle: "h23" }).format(new Date(iso)) + "Z";

const notamCache = new Map<string, Promise<Bulletin | null>>();
function fetchNotams(leg: PrebriefLeg, alts: string[], fresh = false) {
  const from = new Date(Date.parse(leg.stdUtc) - 60 * 60_000).toISOString();
  const hours = Math.ceil((Date.parse(leg.staUtc) - Date.parse(leg.stdUtc)) / 3600_000) + 4;
  const path = `/api/notams?dep=${leg.dep}&dest=${leg.arr}&alt=${alts.join(",")}&from=${encodeURIComponent(from)}&hours=${hours}`;
  if (!fresh && notamCache.has(path)) return notamCache.get(path)!;
  const p = api<Bulletin>(path).catch(() => null);
  p.then((v) => v === null && notamCache.delete(path));
  notamCache.set(path, p);
  return p;
}

let runwayData: Promise<Record<string, number>> | null = null;
/** Longest runway per airport, from the website's runway file (fetched once). */
const loadLongest = () =>
  (runwayData ??= fetch(`${API_URL}/data/runways.json`)
    .then((r) => r.json())
    .then((d: { airports: Record<string, [string, number, number][]> }) => Object.fromEntries(Object.entries(d.airports).map(([k, v]) => [k, Math.max(0, ...v.map((e) => e[2]))])))
    .catch(() => {
      runwayData = null;
      return {} as Record<string, number>;
    }));

export default function PrebriefingScreen() {
  return (
    <Requires feature="roster">
      <Prebriefing />
    </Requires>
  );
}

function Prebriefing() {
  const { t, rosterEvents } = useApp();
  const c = useTheme();
  const { settings } = useFtlSettings();
  const [now] = useState(() => new Date().toISOString());
  const rotations = useMemo(() => upcomingRotations(rosterEvents, now, settings, 8), [rosterEvents, now, settings]);
  const [pick, setPick] = useState(0);
  const rotation = rotations[Math.min(pick, rotations.length - 1)];
  const loc = (d: Date) => new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(d);

  return (
    <Screen>
      <View style={[styles.warn, { borderColor: c.caution, backgroundColor: c.caution + "1A" }]}>
        <Ionicons name="warning-outline" size={16} color={c.caution} />
        <Txt variant="small" color={c.text} style={{ flex: 1 }}>{t("pb.warning")}</Txt>
      </View>
      <Reminders />
      {rotations.length > 1 ? (
        <Row style={{ flexWrap: "wrap" }}>
          {rotations.map((r, i) => (
            <Chip key={r.id} label={`${loc(new Date(r.legs[0]!.stdUtc))} · ${r.legs.map((l) => l.dep).concat(r.legs[r.legs.length - 1]!.arr).join("–")}`} selected={i === pick} onPress={() => setPick(i)} />
          ))}
        </Row>
      ) : null}
      {!rotation ? (
        <Card>
          <Txt variant="muted">{t("pb.empty")}</Txt>
        </Card>
      ) : (
        <Rotation key={rotation.id} rotation={rotation} />
      )}
    </Screen>
  );
}

function Reminders() {
  const { t, rosterEvents } = useApp();
  const { settings } = useFtlSettings();
  const [on, setOn] = useState(prebriefRemindersOn);
  const toggle = async (v: boolean) => {
    if (v && !(await ensureNotificationPermission().catch(() => false))) return;
    setPrebriefRemindersOn(v);
    setOn(v);
    void schedulePrebriefReminders(rosterEvents, settings, t).catch(() => undefined);
  };
  return (
    <Card>
      <Row style={{ justifyContent: "space-between" }}>
        <Txt style={{ flex: 1 }}>{t("pb.remind")}</Txt>
        <Switch value={on} onValueChange={(v) => void toggle(v)} />
      </Row>
    </Card>
  );
}

function Rotation({ rotation }: { rotation: PrebriefRotation }) {
  const { t } = useApp();
  const c = useTheme();
  const [legIdx, setLegIdx] = useState(0);
  const [focus, setFocus] = useState<string | null>(null);
  // the map zoomed on one airport (ICAO), or the whole rotation (null)
  const [zoomOn, setZoomOn] = useState<string | null>(null);
  const [mapNotams, setMapNotams] = useState<Notam[]>([]);
  const [mapAlts, setMapAlts] = useState<string[]>([]);
  const a = rotation.analysis;
  const margin = a && a.maxFdpMin ? a.maxFdpMin - a.fdpMin : undefined;
  const depTz = lookupAirport(rotation.legs[0]!.dep)?.timezone;
  const localTime = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", timeZone: depTz ?? "UTC" }).format(new Date(iso));
    } catch {
      return z(iso);
    }
  };
  return (
    <>
      <View style={styles.tiles}>
        <Tile label={t("pb.report")} value={z(rotation.reportUtc)} sub={`${localTime(rotation.reportUtc)} ${t("pb.local")}`} />
        <Tile label={t("pb.maxFdp")} value={a?.maxFdpMin ? formatDuration(a.maxFdpMin) : "—"} sub={a ? t("pb.planned", { v: formatDuration(a.fdpMin) }) : undefined} />
        <Tile label={t("pb.release")} value={z(rotation.releaseUtc)} sub={rotation.releaseKnown ? undefined : t("pb.estimated")} />
        <Tile label={t("pb.margin")} value={margin != null ? formatDuration(Math.abs(margin)) : "—"} color={margin == null ? undefined : margin < 0 ? c.warning : margin < 30 ? c.caution : c.success} />
      </View>
      <NotamMapCard legs={rotation.legs} legIdx={legIdx} notams={mapNotams} alts={mapAlts} focus={focus} onSelect={(id) => setFocus((f) => (f === id ? null : id))} zoomOn={zoomOn} onZoom={(icao) => (setZoomOn(icao), setFocus(null))} />
      {rotation.legs.map((l, i) => (
        <LegCard
          key={l.id + i}
          leg={l}
          selected={i === legIdx}
          onSelect={() => (setLegIdx(i), setZoomOn(null))}
          onZoom={(icao) => {
            setLegIdx(i);
            setFocus(null);
            setZoomOn(icao);
          }}
          focus={focus}
          onFocus={(id) => {
            setLegIdx(i);
            setZoomOn(null);
            setFocus(id);
          }}
          onMap={(n, alts) => {
            if (i !== legIdx) return;
            setMapNotams(n);
            setMapAlts(alts);
          }}
        />
      ))}
      <You rotation={rotation} />
      <Txt variant="small">{t("pb.disclaimer")}</Txt>
    </>
  );
}

function Tile({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  const c = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: glass(c).strong, borderColor: color ?? glass(c).edge }]}>
      <Txt variant="label" style={{ fontSize: 11, textTransform: "uppercase" }}>{label}</Txt>
      <Txt mono style={{ fontSize: 19, fontWeight: "700" }} color={color ?? c.text}>{value}</Txt>
      {sub ? <Txt variant="small" style={{ fontSize: 11.5 }}>{sub}</Txt> : null}
    </View>
  );
}

// ------------------------------------------------------------------ map

function NotamMapCard({ legs, legIdx, notams, alts, focus, onSelect, zoomOn, onZoom }: { legs: PrebriefLeg[]; legIdx: number; notams: Notam[]; alts: string[]; focus: string | null; onSelect: (id: string) => void; zoomOn: string | null; onZoom: (icao: string | null) => void }) {
  const { t } = useApp();
  const c = useTheme();
  const map = React.useRef<MapView>(null);
  /** obstacle pins, to close their bubble when the NOTAM is tapped a second time */
  const pins = React.useRef<Record<string, { hideCallout: () => void } | null>>({});
  React.useEffect(() => {
    for (const [k, r] of Object.entries(pins.current)) if (!focus || !k.startsWith(`${focus}-`)) r?.hideCallout();
  }, [focus]);
  const shapes = useMemo(() => notams.map((n) => ({ n, g: notamGeometry(n), imp: notamImportance(n) })).filter((x) => x.g.shapes.length), [notams]);
  const leg = legs[legIdx]!;
  const pts = useMemo(() => {
    const ids = [...new Set([...legs.flatMap((l) => [l.dep, l.arr]), ...alts])];
    return ids.map((icao) => ({ icao, a: lookupAirport(icao) })).filter((x) => !!x.a);
  }, [legs, alts]);
  const region = useMemo(() => {
    const lats = pts.map((p) => p.a!.lat);
    const lons = pts.map((p) => p.a!.lon);
    if (!lats.length) return undefined;
    const [minLat, maxLat, minLon, maxLon] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
    return { latitude: (minLat + maxLat) / 2, longitude: (minLon + maxLon) / 2, latitudeDelta: Math.max(1, (maxLat - minLat) * 1.4), longitudeDelta: Math.max(1, (maxLon - minLon) * 1.4) };
  }, [pts]);
  useEffect(() => {
    const x = focus ? shapes.find((s) => s.n.id === focus) : undefined;
    const b = x && geometryBounds(x.g);
    if (!b) return;
    const pad = 0.02;
    map.current?.animateToRegion({ latitude: (b.north + b.south) / 2, longitude: (b.east + b.west) / 2, latitudeDelta: Math.max(0.03, b.north - b.south + pad), longitudeDelta: Math.max(0.03, b.east - b.west + pad) }, 400);
  }, [focus, shapes]);
  // zoom on one airport (about 12 NM around it), or back to the whole rotation
  useEffect(() => {
    const a = zoomOn ? lookupAirport(zoomOn) : undefined;
    if (a) map.current?.animateToRegion({ latitude: a.lat, longitude: a.lon, latitudeDelta: 0.4, longitudeDelta: 0.4 / Math.max(0.2, Math.cos((a.lat * Math.PI) / 180)) }, 400);
    else if (!zoomOn && region) map.current?.animateToRegion(region, 400);
  }, [zoomOn, region]);
  if (!region) return null;
  const role = (icao: string) => (alts.includes(icao) ? "alt" : legs.some((l) => l.dep === icao) ? "dep" : "dest");
  return (
    <Card style={{ padding: 0, overflow: "hidden" }}>
      <View style={{ height: 300 }}>
        <MapView ref={map} style={StyleSheet.absoluteFill} initialRegion={region} userInterfaceStyle={c.scheme} onPress={(e) => e.nativeEvent.action !== "marker-press" && focus && onSelect(focus)}>
          {legs.map((l, i) => {
            const d = lookupAirport(l.dep);
            const r = lookupAirport(l.arr);
            return d && r ? <Polyline key={i} coordinates={[{ latitude: d.lat, longitude: d.lon }, { latitude: r.lat, longitude: r.lon }]} strokeColor={i === legIdx ? c.accent : c.muted} strokeWidth={i === legIdx ? 3 : 2} geodesic /> : null;
          })}
          {pts.map((p) => (
            <Marker key={p.icao} coordinate={{ latitude: p.a!.lat, longitude: p.a!.lon }} title={p.icao} description={p.a!.name} pinColor={ROLE_COLOR[role(p.icao)]} />
          ))}
          {shapes.flatMap(({ n, g, imp }) =>
            g.shapes.map((s, i) => {
              const col = IMP_COLOR[imp];
              const on = n.id === focus;
              const key = `${n.id}-${i}`;
              if (s.kind === "circle")
                return <Circle key={key} center={{ latitude: s.center.lat, longitude: s.center.lon }} radius={s.radiusNm * 1852} strokeColor={col} strokeWidth={on ? 3 : g.source === "qline" ? 1 : 2} fillColor={col + (on ? "55" : g.source === "qline" ? "10" : "26")} />;
              if (s.kind === "polygon")
                return <Polygon key={key} coordinates={s.points.map((p) => ({ latitude: p.lat, longitude: p.lon }))} strokeColor={col} strokeWidth={on ? 3 : 2} fillColor={col + (on ? "55" : "26")} tappable onPress={() => onSelect(n.id)} />;
              return (
                <Marker key={key} ref={(r) => { pins.current[key] = r; }} coordinate={{ latitude: s.point.lat, longitude: s.point.lon }} title={n.ref} description={s.point.heightFt ? t("pb.agl", { v: s.point.heightFt }) : n.location} onPress={() => onSelect(n.id)} anchor={{ x: 0.5, y: 0.5 }}>
                  <Ionicons name="triangle" size={on ? 18 : 12} color={col} />
                </Marker>
              );
            }),
          )}
        </MapView>
      </View>
      <View style={{ padding: space.md, gap: 6 }}>
        <Txt variant="small">{t("pb.mapTitle", { leg: `${leg.dep} → ${leg.arr}` })}</Txt>
        <Row style={{ flexWrap: "wrap" }} gap={6}>
          <Chip label={t("pb.mapAll")} selected={zoomOn === null} onPress={() => onZoom(null)} />
          {[leg.dep, leg.arr, ...alts].filter((x, i, a) => a.indexOf(x) === i).map((icao) => (
            <Chip key={icao} label={icao} selected={zoomOn === icao} onPress={() => onZoom(icao)} />
          ))}
        </Row>
        <Row style={{ flexWrap: "wrap" }} gap={space.md}>
          {(["critical", "high", "normal"] as const).map((k) => (
            <Row key={k} gap={4}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: IMP_COLOR[k] }} />
              <Txt variant="small" style={{ fontSize: 11.5 }}>{t(`pb.imp.${k}` as I18nKey)}</Txt>
            </Row>
          ))}
          <Txt variant="small" style={{ fontSize: 11.5 }}>▲ {t("pb.obstacle")}</Txt>
        </Row>
      </View>
    </Card>
  );
}

// ------------------------------------------------------------------ leg

function useChosenAlternates(dest: string) {
  const k = `prebrief.alt.${dest}`;
  const read = () => {
    try {
      const s = Storage.getItemSync(k);
      return s ? (JSON.parse(s) as string[]) : null;
    } catch {
      return null;
    }
  };
  const [v, setV] = useState<string[] | null>(read);
  const save = (list: string[]) => {
    setV(list);
    try {
      Storage.setItemSync(k, JSON.stringify(list));
    } catch {
      /* not kept */
    }
  };
  return [v, save] as const;
}

function LegCard({ leg, selected, onSelect, onZoom, focus, onFocus, onMap }: { leg: PrebriefLeg; selected: boolean; onSelect: () => void; onZoom: (icao: string) => void; focus: string | null; onFocus: (id: string) => void; onMap: (n: Notam[], alts: string[]) => void }) {
  const { t, locale } = useApp();
  const c = useTheme();
  const [chosen, setChosen] = useChosenAlternates(leg.arr);
  const [suggested, setSuggested] = useState<{ icao: string; distanceNm: number }[] | null>(null);
  const [adding, setAdding] = useState("");
  const [bulletin, setBulletin] = useState<Bulletin | null | undefined>(undefined);
  const [tick, setTick] = useState(0);
  const night = useMemo(() => legNight(leg, (icao) => lookupAirport(icao)), [leg]);

  useEffect(() => {
    let alive = true;
    loadLongest().then((longest) => {
      if (!alive) return;
      const d = lookupAirport(leg.arr);
      if (!d) return setSuggested([]);
      const near = airports().list.filter((x) => Math.abs(x.lat - d.lat) < 4 && Math.abs(x.lon - d.lon) < 6 && (x.size ?? 0) >= 2);
      const sites: AlternateSite[] = near.map((x) => ({ icao: x.icao, name: x.name, lat: x.lat, lon: x.lon, size: x.size, runwayFt: longest[x.icao] }));
      setSuggested(suggestAlternates({ icao: d.icao, name: d.name, lat: d.lat, lon: d.lon, size: d.size, runwayFt: longest[d.icao] }, sites, { count: 4 }));
    });
    return () => {
      alive = false;
    };
  }, [leg.arr]);

  const alts = chosen ?? (suggested ?? []).slice(0, 2).map((s) => s.icao);
  const altKey = alts.join(",");
  const ready = chosen !== null || suggested !== null;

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
    if (!selected) return;
    onMap(split ? (["dep", "dest", "alt", "enroute", "other"] as NotamRole[]).flatMap((r) => split[r].relevant) : [], alts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, split, altKey]);

  const block = Math.round((Date.parse(leg.staUtc) - Date.parse(leg.stdUtc)) / 60_000);
  const toggle = (icao: string) => setChosen(alts.includes(icao) ? alts.filter((x) => x !== icao) : [...alts, icao].slice(0, 4));

  return (
    <Card style={selected ? { borderWidth: 2, borderColor: c.accent } : undefined}>
      <Pressable onPress={onSelect}>
        <Txt style={{ fontSize: 20, fontWeight: "700" }}>{leg.dep} → {leg.arr}</Txt>
        <Txt variant="small" mono>
          {leg.flightNumber ? `${leg.flightNumber} · ` : ""}{z(leg.stdUtc)} → {z(leg.staUtc)} · {formatDuration(block)}{leg.deadhead ? ` · ${t("pb.deadhead")}` : ""}
        </Txt>
        {night.takeoff || night.landing ? (
          <Txt variant="small" color="#5856D6">🌙 {night.takeoff && night.landing ? t("pb.nightBoth") : night.takeoff ? t("pb.nightTakeoff") : t("pb.nightLanding")}</Txt>
        ) : null}
      </Pressable>

      <Txt variant="label">{t("pb.depWx", { icao: leg.dep })}</Txt>
      <AirportWeather icao={leg.dep} compact />
      <Txt variant="label">{t("pb.arrWx", { icao: leg.arr, at: z(leg.staUtc) })}</Txt>
      <AirportWeather icao={leg.arr} compact />

      <Txt variant="label">{t("pb.alternates")}</Txt>
      <Row style={{ flexWrap: "wrap" }}>
        {[...new Set([...alts, ...(suggested ?? []).map((s) => s.icao)])].map((icao) => {
          const s = suggested?.find((x) => x.icao === icao);
          return <Chip key={icao} label={`${icao}${s ? ` · ${s.distanceNm} NM` : ""}`} selected={alts.includes(icao)} onPress={() => toggle(icao)} />;
        })}
        <TextInput
          value={adding}
          onChangeText={(v) => setAdding(v.toUpperCase())}
          maxLength={4}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder={t("pb.addAlt")}
          placeholderTextColor={c.muted}
          onSubmitEditing={() => {
            const v = adding.trim();
            if (/^[A-Z]{4}$/.test(v) && !alts.includes(v)) setChosen([...alts, v].slice(0, 4));
            setAdding("");
          }}
          style={[styles.addAlt, { color: c.text, borderColor: glass(c).edge }]}
        />
      </Row>
      <Txt variant="small" style={{ fontSize: 12 }}>{t("pb.altNote")}</Txt>

      <Row style={{ justifyContent: "space-between", marginTop: space.sm }}>
        <Txt variant="h2">NOTAM</Txt>
        <Pressable onPress={() => setTick((x) => x + 1)} hitSlop={10}>
          <Ionicons name="refresh" size={17} color={c.muted} />
        </Pressable>
      </Row>
      {bulletin === undefined ? (
        <Row>
          <ActivityIndicator color={c.accent} />
          <Txt variant="small">{t("pb.notamLoading")}</Txt>
        </Row>
      ) : !bulletin || !split ? (
        <Txt variant="small">{t("pb.notamUnavailable")}</Txt>
      ) : (
        <>
          {(["dep", "dest", "alt", "enroute", "other"] as NotamRole[]).map((r) =>
            split[r].relevant.length ? (
              <NotamGroup key={r} role={r} leg={leg} list={split[r].relevant} alts={bulletin.aerodromes.filter((x) => x.role === "alt").map((x) => x.icao)} focus={focus} onFocus={onFocus} onZoom={onZoom} />
            ) : null,
          )}
          <Txt variant="small" style={{ fontSize: 11 }}>
            {t("pb.source", { source: bulletin.source, id: bulletin.pibUid ?? "—", at: short(bulletin.issued ?? bulletin.fetchedAt, locale) })}
          </Txt>
        </>
      )}
    </Card>
  );
}

function NotamGroup({ role, leg, list, alts, focus, onFocus, onZoom }: { role: NotamRole; leg: PrebriefLeg; list: Notam[]; alts: string[]; focus: string | null; onFocus: (id: string) => void; onZoom: (icao: string) => void }) {
  const { t } = useApp();
  const c = useTheme();
  const [open, setOpen] = useState(false);
  const important = list.filter((n) => ["critical", "high"].includes(notamImportance(n)));
  const shown = open ? list : important.slice(0, 3);
  const places = role === "dep" ? [leg.dep] : role === "dest" ? [leg.arr] : role === "alt" ? alts : [];
  const place = places.join(", ");
  return (
    <View style={{ gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: glass(c).edge, paddingTop: 6 }}>
      <Pressable onPress={() => setOpen((v) => !v)}>
        <Row style={{ justifyContent: "space-between" }}>
          <Txt style={{ fontWeight: "600" }}>{t(`pb.role.${role}` as I18nKey)} <Txt variant="small">{place}</Txt></Txt>
          <Txt variant="small">{t("pb.count", { important: important.length, total: list.length })} {open ? "▴" : "▾"}</Txt>
        </Row>
      </Pressable>
      {places.length ? (
        <Row style={{ flexWrap: "wrap" }} gap={space.md}>
          {places.map((icao) => (
            <Pressable key={icao} onPress={() => onZoom(icao)} hitSlop={8}>
              <Txt variant="small" color={c.accent}>📍 {t("pb.mapAirport", { icao })}</Txt>
            </Pressable>
          ))}
        </Row>
      ) : null}
      {shown.map((n) => (
        <NotamRow key={n.id} n={n} focused={focus === n.id} onFocus={onFocus} />
      ))}
      {!open && list.length > shown.length ? (
        <Pressable onPress={() => setOpen(true)}>
          <Txt variant="small" color={c.accent}>{t("pb.seeAll", { n: list.length })}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

function NotamRow({ n, focused, onFocus }: { n: Notam; focused: boolean; onFocus: (id: string) => void }) {
  const { t, locale } = useApp();
  const c = useTheme();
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
      ? t("pb.startsIn", { v: notamSpan(timing.startsInMin ?? 0, lang) })
      : timing.permanent
        ? t("pb.permanent")
        : t("pb.endsIn", { v: notamSpan(timing.endsInMin ?? 0, lang) });
  return (
    <View style={[styles.notam, { borderLeftColor: IMP_COLOR[imp], backgroundColor: glass(c).input }, focused && { borderWidth: 1.5, borderColor: c.accent }]}>
      <Row style={{ flexWrap: "wrap" }} gap={6}>
        <Txt variant="small" color={IMP_COLOR[imp]} style={{ fontWeight: "700" }}>{t(`pb.imp.${imp}` as I18nKey)}</Txt>
        <Txt variant="small" mono color={c.text}>{n.ref}</Txt>
        <Txt variant="small">{n.location}</Txt>
        {geo.shapes.length ? (
          <Pressable onPress={() => onFocus(n.id)} hitSlop={8} style={{ marginLeft: "auto" }}>
            <Txt variant="small" color={c.accent}>📍 {geo.source === "qline" ? t("pb.mapApprox") : t("pb.map")}</Txt>
          </Pressable>
        ) : null}
      </Row>
      <Txt variant="small" color={c.text} style={{ fontSize: 12.5 }}>
        {state} · {t("pb.from")} {short(n.start, locale)} {t("pb.to")} {n.end ? `${short(n.end, locale)}${n.estimated ? ` (${t("pb.est")})` : ""}` : t("pb.perm")}
      </Txt>
      {n.schedule ? <Txt variant="small" style={{ fontSize: 12.5 }}>{t("pb.schedule")} : {notamScheduleText(n.schedule, lang)}</Txt> : null}
      {levels ? <Txt variant="small" style={{ fontSize: 12.5 }}>{t("pb.levels")} : {levels}</Txt> : null}
      {obstacles.length ? (
        <Txt variant="small" style={{ fontSize: 12.5 }}>
          {obstacles.map((o) => `▲ ${[o.heightFt ? t("pb.agl", { v: o.heightFt }) : null, o.elevationFt ? t("pb.amsl", { v: o.elevationFt }) : null].filter(Boolean).join(" · ")}`).join("   ")}
        </Txt>
      ) : null}
      <Txt style={[mono, { fontSize: 11.5, lineHeight: 15 }]}>{french ? n.textFr : n.text}</Txt>
      {lang === "fr" && n.textFr ? (
        <Pressable onPress={() => setOriginal((v) => !v)}>
          <Txt variant="small" style={{ fontSize: 11.5 }}>{original ? t("pb.showFrench") : t("pb.showOriginal")}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

// ------------------------------------------------------------------ you

function You({ rotation }: { rotation: PrebriefRotation }) {
  const { t, flights, licenses } = useApp();
  const day = rotation.legs[0]!.stdUtc.slice(0, 10);
  const type = rotation.legs.find((l) => !l.deadhead)?.aircraftTypeIcao;
  const rec = useMemo(() => computeRecency(flights, day, type ? [type] : undefined), [flights, day, type]);
  const expiring = licenses
    .filter((l) => !l.deletedAt && l.validUntil)
    .map((l) => ({ l, days: Math.round((Date.parse(l.validUntil!) - Date.parse(day)) / 86_400_000) }))
    .filter((x) => x.days <= 45)
    .sort((a, b) => a.days - b.days);
  const rest = rotation.analysis?.restBeforeMin;
  const minRest = rotation.analysis?.minRestBeforeMin;
  return (
    <Card>
      <Txt variant="h2">{t("pb.you")}</Txt>
      <Txt>
        {rec.passengers.valid ? "✅" : "⚠️"} {t("pb.recency", { n: rec.passengers.landings, type: type ?? t("pb.anyType") })}
      </Txt>
      {rest != null && minRest != null ? <Txt>{rest >= minRest ? "✅" : "⚠️"} {t("pb.rest", { v: formatDuration(rest), min: formatDuration(minRest) })}</Txt> : null}
      {expiring.length === 0 ? (
        <Txt>✅ {t("pb.docsOk")}</Txt>
      ) : (
        expiring.map(({ l, days }) => (
          <Txt key={l.id}>{days < 0 ? "⛔" : "⚠️"} {days < 0 ? t("pb.docExpired", { name: l.code || l.kind }) : t("pb.docExpires", { name: l.code || l.kind, n: days })}</Txt>
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  warn: { flexDirection: "row", gap: 8, alignItems: "flex-start", borderWidth: 1, borderRadius: 14, padding: 10 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: { flexBasis: "47%", flexGrow: 1, borderRadius: 14, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8 },
  addAlt: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, minWidth: 90, fontSize: 13 },
  notam: { borderLeftWidth: 4, borderRadius: 10, padding: 8, gap: 3 },
});
