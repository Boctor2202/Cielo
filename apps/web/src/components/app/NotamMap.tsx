"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- google.maps is loaded at runtime, typed loosely here */
import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { geometryBounds, type NotamGeometry, type NotamImportance } from "@cielo/core";
import { DAY, NIGHT, loadGoogle } from "./GoogleRoutesMap";
import { currentTheme } from "@/lib/theme";

export const IMPORTANCE_COLOR: Record<NotamImportance, string> = { critical: "#dc2626", high: "#ea580c", normal: "#2563eb", low: "#64748b" };

export interface MapNotam {
  id: string;
  ref: string;
  title: string;
  importance: NotamImportance;
  geometry: NotamGeometry;
}

export interface MapAirport {
  icao: string;
  lat: number;
  lon: number;
  role: "dep" | "dest" | "alt";
}

/** Rough size of a NOTAM's drawing (NM²), to draw the large zones first and keep the small ones clickable on top. */
function shapeSize(n: MapNotam): number {
  let a = 0;
  for (const s of n.geometry.shapes) {
    if (s.kind === "circle") a = Math.max(a, Math.PI * s.radiusNm * s.radiusNm);
    else if (s.kind === "polygon") {
      const b = geometryBounds({ ...n.geometry, shapes: [s] });
      if (b) a = Math.max(a, (b.north - b.south) * 60 * (b.east - b.west) * 60 * Math.cos((b.north * Math.PI) / 180));
    }
  }
  return a;
}
const bySizeDesc = (list: MapNotam[]) => [...list].sort((a, b) => shapeSize(b) - shapeSize(a));

const ROLE_COLOR = { dep: "#16a34a", dest: "#0e2a47", alt: "#7c3aed" } as const;
const OBSTACLE = "M 0,-9 L 7,5 L -7,5 Z";

/**
 * The legs of the rotation, their airports and every NOTAM that has a place:
 * circles, areas and obstacles, coloured by importance. A click on a zone
 * selects its NOTAM in the list; `focus` centres the map on one.
 */
/** A view centred on one airport: the square around it, radius in NM. */
export interface MapZoom {
  lat: number;
  lon: number;
  radiusNm: number;
}

const zoomBounds = (z: MapZoom) => {
  const dLat = z.radiusNm / 60;
  const dLon = z.radiusNm / (60 * Math.max(0.1, Math.cos((z.lat * Math.PI) / 180)));
  return { south: z.lat - dLat, north: z.lat + dLat, west: z.lon - dLon, east: z.lon + dLon };
};

export function NotamMap({ legs, airports, notams, focus, onSelect, zoom }: { legs: [MapAirport, MapAirport][]; airports: MapAirport[]; notams: MapNotam[]; focus?: string | null; onSelect: (id: string) => void; zoom?: MapZoom | null }) {
  const el = useRef<HTMLDivElement>(null);
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;
  const locale = useLocale();
  const [failed, setFailed] = useState(!key);
  const map = useRef<any>(null);
  const g = useRef<any>(null);
  const drawn = useRef<any[]>([]);
  const info = useRef<any>(null);
  /** the NOTAM whose detail is open on the map (a second click on it closes it) */
  const openId = useRef<string | null>(null);
  /** the drawn zones of each NOTAM, to outline the one selected */
  const zones = useRef<Map<string, { shape: any; approx: boolean }[]>>(new Map());
  const [ready, setReady] = useState(false);
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    if (!key || failed) return;
    let alive = true;
    const dark = currentTheme() === "dark";
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => alive && setFailed(true);
    loadGoogle<any>(key, locale)
      .then((google) => {
        if (!alive || !el.current) return;
        g.current = google;
        map.current = new google.maps.Map(el.current, {
          center: { lat: 46, lng: 5 },
          zoom: 5,
          styles: dark ? NIGHT : DAY,
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: true,
          clickableIcons: false,
          backgroundColor: dark ? "#0a1626" : "#e9eef3",
        });
        info.current = new google.maps.InfoWindow();
        info.current.addListener("closeclick", () => (openId.current = null));
        // a click elsewhere on the map closes the detail
        map.current.addListener("click", () => {
          info.current.close();
          openId.current = null;
        });
        setReady(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [key, failed, locale]);

  // draw (again) when the data changes
  useEffect(() => {
    const google = g.current;
    const m = map.current;
    if (!ready || !google || !m) return;
    for (const d of drawn.current) d.setMap(null);
    drawn.current = [];
    const dark = currentTheme() === "dark";
    const bounds = new google.maps.LatLngBounds();
    for (const [a, b] of legs) {
      const path = [{ lat: a.lat, lng: a.lon }, { lat: b.lat, lng: b.lon }];
      drawn.current.push(new google.maps.Polyline({ path, map: m, geodesic: true, strokeColor: dark ? "#22c55e" : "#16a34a", strokeOpacity: 0.9, strokeWeight: 3, clickable: false, zIndex: 2 }));
      path.forEach((p) => bounds.extend(p));
    }
    for (const a of airports) {
      bounds.extend({ lat: a.lat, lng: a.lon });
      drawn.current.push(
        new google.maps.Marker({
          map: m,
          position: { lat: a.lat, lng: a.lon },
          zIndex: 50,
          label: { text: a.icao, fontSize: "11px", fontWeight: "700", color: dark ? "#e8eef5" : "#0e2a47" },
          icon: { path: google.maps.SymbolPath.CIRCLE, scale: 6, fillColor: ROLE_COLOR[a.role], fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2, labelOrigin: new google.maps.Point(0, -2.6) },
        }),
      );
    }
    info.current.close();
    openId.current = null;
    const open = (n: MapNotam, at: { lat: number; lng: number }) => {
      if (openId.current === n.id) {
        info.current.close();
        openId.current = null;
        select.current(n.id);
        return;
      }
      openId.current = n.id;
      const head = document.createElement("b");
      head.style.cssText = "font:600 13px system-ui;color:#0e2a47";
      head.textContent = n.ref;
      const div = document.createElement("div");
      div.style.cssText = "font:12px system-ui;max-width:240px;color:#0e2a47";
      div.textContent = n.title;
      // the reference sits in the header, next to the close button
      if (typeof info.current.setHeaderContent === "function") info.current.setHeaderContent(head);
      else div.prepend(head, document.createElement("br"));
      info.current.setContent(div);
      info.current.setPosition(at);
      info.current.open({ map: m });
      select.current(n.id);
    };
    zones.current = new Map();
    // the largest zones first and lowest, so a small zone inside a large one stays clickable
    const ordered = bySizeDesc(notams);
    ordered.forEach((n, rank) => {
      const color = IMPORTANCE_COLOR[n.importance];
      const approx = n.geometry.source === "qline";
      const mine: { shape: any; approx: boolean }[] = [];
      zones.current.set(n.id, mine);
      for (const s of n.geometry.shapes) {
        if (s.kind === "circle") {
          const c = new google.maps.Circle({ map: m, center: { lat: s.center.lat, lng: s.center.lon }, radius: s.radiusNm * 1852, strokeColor: color, strokeOpacity: approx ? 0.5 : 0.9, strokeWeight: approx ? 1 : 2, fillColor: color, fillOpacity: approx ? 0.05 : 0.15, zIndex: 10 + rank });
          // the detail opens where the pilot clicked, not at the centre of the circle
          c.addListener("click", (e: any) => open(n, { lat: e.latLng.lat(), lng: e.latLng.lng() }));
          drawn.current.push(c);
          mine.push({ shape: c, approx });
        } else if (s.kind === "polygon") {
          const p = new google.maps.Polygon({ map: m, paths: s.points.map((x) => ({ lat: x.lat, lng: x.lon })), strokeColor: color, strokeOpacity: 0.9, strokeWeight: 2, fillColor: color, fillOpacity: 0.15, zIndex: 10 + rank });
          mine.push({ shape: p, approx: false });
          p.addListener("click", (e: any) => open(n, { lat: e.latLng.lat(), lng: e.latLng.lng() }));
          drawn.current.push(p);
        } else {
          const pos = { lat: s.point.lat, lng: s.point.lon };
          const mk = new google.maps.Marker({
            map: m,
            position: pos,
            zIndex: 10_000 + rank,
            title: `${n.ref}${s.point.heightFt ? ` · ${s.point.heightFt} ft AGL` : ""}`,
            icon: { path: OBSTACLE, scale: 1, fillColor: color, fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 1.5 },
          });
          mk.addListener("click", () => open(n, pos));
          drawn.current.push(mk);
        }
      }
    });
    if (zoom) {
      const b = zoomBounds(zoom);
      m.fitBounds(new google.maps.LatLngBounds({ lat: b.south, lng: b.west }, { lat: b.north, lng: b.east }), 20);
    } else if (!bounds.isEmpty()) m.fitBounds(bounds, 48);
  }, [ready, legs, airports, notams, zoom]);

  // outline the selected NOTAM's zones
  useEffect(() => {
    for (const [id, list] of zones.current)
      for (const { shape, approx } of list)
        shape.setOptions(id === focus ? { strokeWeight: 4, strokeOpacity: 1, fillOpacity: 0.3 } : { strokeWeight: approx ? 1 : 2, strokeOpacity: approx ? 0.5 : 0.9, fillOpacity: approx ? 0.05 : 0.15 });
  }, [focus, ready, notams]);

  // centre on the NOTAM picked in the list
  useEffect(() => {
    const google = g.current;
    const m = map.current;
    if (!ready || !google || !m || !focus) return;
    const n = notams.find((x) => x.id === focus);
    const b = n && geometryBounds(n.geometry);
    if (!b) return;
    const lb = new google.maps.LatLngBounds({ lat: b.south, lng: b.west }, { lat: b.north, lng: b.east });
    if (b.north - b.south < 0.02 && b.east - b.west < 0.02) {
      m.setCenter(lb.getCenter());
      m.setZoom(13);
    } else m.fitBounds(lb, 60);
  }, [focus, ready, notams]);

  if (failed) return <SvgNotamMap legs={legs} airports={airports} notams={notams} focus={focus} onSelect={onSelect} zoom={zoom} />;
  return <div ref={el} className="h-[420px] overflow-hidden rounded-xl border border-border" />;
}

/** Without Google Maps: the same drawing on a plain frame (no background map). */
function SvgNotamMap({ legs, airports, notams, focus, onSelect, zoom }: { legs: [MapAirport, MapAirport][]; airports: MapAirport[]; notams: MapNotam[]; focus?: string | null; onSelect: (id: string) => void; zoom?: MapZoom | null }) {
  const pts: { lat: number; lon: number }[] = airports.map((a) => ({ lat: a.lat, lon: a.lon }));
  const f = focus ? notams.find((n) => n.id === focus) : undefined;
  const fb = f ? geometryBounds(f.geometry) : zoom ? zoomBounds(zoom) : undefined;
  if (fb) pts.splice(0, pts.length, { lat: fb.south - 0.05, lon: fb.west - 0.08 }, { lat: fb.north + 0.05, lon: fb.east + 0.08 });
  if (!pts.length) return null;
  const padLat = fb ? 0 : 0.4;
  const padLon = fb ? 0 : 0.6;
  const minLat = Math.min(...pts.map((p) => p.lat)) - padLat;
  const maxLat = Math.max(...pts.map((p) => p.lat)) + padLat;
  const minLon = Math.min(...pts.map((p) => p.lon)) - padLon;
  const maxLon = Math.max(...pts.map((p) => p.lon)) + padLon;
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const W = 600;
  const s = W / Math.max((maxLon - minLon) * k, 0.01);
  const H = Math.min(520, Math.max(260, (maxLat - minLat) * s));
  const sy = Math.min(s, H / Math.max(maxLat - minLat, 0.01));
  const x = (lon: number) => (lon - minLon) * k * sy + (W - (maxLon - minLon) * k * sy) / 2;
  const y = (lat: number) => (maxLat - lat) * sy + (H - (maxLat - minLat) * sy) / 2;
  const nm = sy / 60;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-border bg-surface-2">
      {legs.map(([a, b], i) => (
        <line key={i} x1={x(a.lon)} y1={y(a.lat)} x2={x(b.lon)} y2={y(b.lat)} stroke="var(--accent)" strokeWidth={2.5} />
      ))}
      {[...bySizeDesc(notams).filter((n) => n.id !== focus), ...notams.filter((n) => n.id === focus)].map((n) =>
        n.geometry.shapes.map((sh, i) => {
          const c = IMPORTANCE_COLOR[n.importance];
          const on = n.id === focus;
          const key = `${n.id}-${i}`;
          const common = { stroke: c, fill: c, onClick: () => onSelect(n.id), style: { cursor: "pointer" } };
          if (sh.kind === "circle")
            return <ellipse key={key} {...common} cx={x(sh.center.lon)} cy={y(sh.center.lat)} rx={Math.max(2, sh.radiusNm * nm)} ry={Math.max(2, sh.radiusNm * nm)} fillOpacity={on ? 0.3 : 0.12} strokeWidth={on ? 2.5 : 1.2} strokeOpacity={n.geometry.source === "qline" ? 0.5 : 0.9} />;
          if (sh.kind === "polygon") return <polygon key={key} {...common} points={sh.points.map((p) => `${x(p.lon)},${y(p.lat)}`).join(" ")} fillOpacity={on ? 0.3 : 0.12} strokeWidth={on ? 2.5 : 1.2} />;
          const px = x(sh.point.lon);
          const py = y(sh.point.lat);
          const r = on ? 8 : 5;
          return <path key={key} {...common} d={`M${px},${py - r} L${px + r * 0.8},${py + r * 0.6} L${px - r * 0.8},${py + r * 0.6} Z`} stroke="#fff" strokeWidth={1} />;
        }),
      )}
      {airports.map((a) => (
        <g key={a.icao}>
          <circle cx={x(a.lon)} cy={y(a.lat)} r={5} fill={ROLE_COLOR[a.role]} stroke="#fff" strokeWidth={1.5} />
          <text x={x(a.lon) + 8} y={y(a.lat) + 4} fontSize={12} fontWeight={700} fill="var(--text)">{a.icao}</text>
        </g>
      ))}
    </svg>
  );
}
