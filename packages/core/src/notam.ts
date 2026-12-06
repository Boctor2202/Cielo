// NOTAM reading helpers for the Prébriefing.
//
// The NOTAM text itself is never changed (the SIA licence asks that the data
// is not altered). Everything here is derived information shown next to it:
// when the NOTAM applies, where it is on a map, and how much it matters.

import type { LatLon } from "./geo";

export type NotamSection = "AD" | "FIR" | "WAR";
export type NotamRole = "dep" | "dest" | "alt" | "enroute" | "other";

export interface NotamQLine {
  fir: string;
  code23: string;
  code45: string;
  traffic: string;
  purpose: string;
  scope: string;
  lower: number;
  upper: number;
}

/** One NOTAM, as served by /api/notams (normalised from the SIA bulletin). */
export interface Notam {
  id: string;
  /** "A6416/26" */
  ref: string;
  type: "N" | "R" | "C";
  /** For a replacing or cancelling NOTAM, the one it replaces ("A6381/26"). */
  replaces?: string;
  /** Item A: the aerodrome or FIR it applies to. */
  location: string;
  section: NotamSection;
  /** SIA category key (obstacles, procedures, aire_mouvement…). */
  category?: string;
  /** Where it sits in the bulletin. */
  role: NotamRole;
  q: NotamQLine;
  /** Q-line centre ("4858N00226E") and radius in NM. */
  coordinates?: string;
  radiusNm?: number;
  /** ISO UTC. */
  start: string;
  /** ISO UTC, or null for a permanent NOTAM. */
  end: string | null;
  /** The end time is an estimate (EST). */
  estimated: boolean;
  /** Item D, the schedule inside the validity period ("DAILY 2300-0530"). */
  schedule?: string;
  /** Items F and G, the vertical limits. */
  lowerLimit?: string;
  upperLimit?: string;
  /** Item E, as published (English). */
  text: string;
  /** Item E in French, when the issuing office publishes it. */
  textFr?: string;
}

// ---------------------------------------------------------------- coordinates

const COORD_RE =
  /(?<![\d.])(\d{2})(\d{2})(\d{2}(?:[.,]\d+)?)?\s?([NS])\s?(\d{3})(\d{2})(\d{2}(?:[.,]\d+)?)?\s?([EW])(?![A-Z])/g;

function dms(d: string, m: string, s: string | undefined, hemi: string): number {
  const v = Number(d) + Number(m) / 60 + (s ? Number(s.replace(",", ".")) / 3600 : 0);
  return hemi === "S" || hemi === "W" ? -v : v;
}

/** "485910N 0022716E", "461351N0060546E", "4858N00226E", "521726.5N 0044048.0E". */
export function parseNotamCoord(s: string): LatLon | undefined {
  COORD_RE.lastIndex = 0;
  const m = COORD_RE.exec(s);
  if (!m) return undefined;
  return toLatLon(m);
}

function toLatLon(m: RegExpExecArray): LatLon | undefined {
  const lat = dms(m[1]!, m[2]!, m[3], m[4]!);
  const lon = dms(m[5]!, m[6]!, m[7], m[8]!);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || Number(m[2]) >= 60 || Number(m[6]) >= 60) return undefined;
  return { lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6 };
}

interface CoordHit {
  at: number;
  end: number;
  p: LatLon;
}

function coordHits(text: string): CoordHit[] {
  const out: CoordHit[] = [];
  COORD_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = COORD_RE.exec(text))) {
    const p = toLatLon(m);
    if (p) out.push({ at: m.index, end: m.index + m[0].length, p });
  }
  return out;
}

// ------------------------------------------------------------------- geometry

export interface NotamPoint extends LatLon {
  /** Obstacle height above ground, in feet, when the text gives one. */
  heightFt?: number;
  /** Top elevation above sea level, in feet, when the text gives one. */
  elevationFt?: number;
}

export type NotamShape =
  | { kind: "circle"; center: LatLon; radiusNm: number }
  | { kind: "polygon"; points: LatLon[] }
  | { kind: "point"; point: NotamPoint };

export interface NotamGeometry {
  shapes: NotamShape[];
  /** "text": read from item E. "qline": only the rough Q-line circle. */
  source: "text" | "qline";
}

const RADIUS_RE = /(\d+(?:[.,]\d+)?)\s?(NM|KM|M)\s+RADIUS|RADIUS\s+(?:OF\s+)?(\d+(?:[.,]\d+)?)\s?(NM|KM|M)\b/g;

function toNm(v: string, unit: string): number {
  const n = Number(v.replace(",", "."));
  if (unit === "KM") return n / 1.852;
  if (unit === "M") return n / 1852;
  return n;
}

/**
 * Obstacle height (above ground) and elevation (above sea level) written near
 * a position: "HEIGHT : 113FT - ELEVATION : 277FT", "ELEV 938FT/806FT AGL",
 * "108.7M / 356.8FT AGL", "MAX HEIGHT 76FT GND , 1317FT AMSL".
 */
function heightsAfter(text: string): Pick<NotamPoint, "heightFt" | "elevationFt"> {
  const out: Pick<NotamPoint, "heightFt" | "elevationFt"> = {};
  const re = /(\d+(?:[.,]\d+)?)\s?(FT|M)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const before = text.slice(Math.max(0, m.index - 14), m.index);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 8);
    const v = Number(m[1]!.replace(",", "."));
    const ft = Math.round(m[2] === "M" ? v / 0.3048 : v);
    // A metre value followed by its feet conversion ("52.4M/172FT"): use the feet.
    if (m[2] === "M" && /^\s?\/\s?\d/.test(after)) continue;
    // Radio or length figures ("JIB 40M", "BOOM : 36M") are not heights.
    if (m[2] === "M" && /(JIB|BOOM|LENGTH|RADIUS|BEYOND|BEFORE|LEFT|RIGHT)\W*$/.test(before)) continue;
    let kind: "agl" | "amsl" | undefined;
    // What follows the figure wins over what precedes it.
    if (/^\s*(AGL|GND)\b/.test(after)) kind = "agl";
    else if (/^\s*(AMSL|MSL)\b/.test(after)) kind = "amsl";
    else if (/(HEIGHT|HGT|AGL)\W*$/.test(before)) kind = "agl";
    else if (/(ELEV(ATION)?|AMSL|ALT)\W*$/.test(before)) kind = "amsl";
    if (kind === "agl" && out.heightFt == null) out.heightFt = ft;
    else if (kind === "amsl" && out.elevationFt == null) out.elevationFt = ft;
  }
  return out;
}

const same = (a: LatLon, b: LatLon) => Math.abs(a.lat - b.lat) < 1e-5 && Math.abs(a.lon - b.lon) < 1e-5;

/**
 * Where a NOTAM is: circles ("1NM RADIUS CENTRED ON …"), polygons ("AREA
 * BOUNDED BY … - …") and points (cranes, obstacles), read from item E. When
 * the text has no coordinates, falls back to the Q-line circle for airspace
 * and warning NOTAMs (aerodrome NOTAMs would only circle the airport).
 */
export function notamGeometry(n: Pick<Notam, "text" | "section" | "coordinates" | "radiusNm" | "q">): NotamGeometry {
  const text = n.text.replace(/\s+/g, " ").toUpperCase();
  const hits = coordHits(text);
  const shapes: NotamShape[] = [];
  const used = new Set<number>();

  // Circles: each radius mention takes the nearest coordinate after it (or,
  // failing that, the nearest one before it: "PSN: X … RADIUS CIRCLE CENTRED ON PSN").
  RADIUS_RE.lastIndex = 0;
  let r: RegExpExecArray | null;
  while ((r = RADIUS_RE.exec(text))) {
    const radiusNm = toNm(r[1] ?? r[3]!, r[2] ?? r[4]!);
    if (!(radiusNm > 0) || radiusNm > 300) continue;
    const after = hits.findIndex((h, i) => !used.has(i) && h.at >= r!.index && h.at - r!.index < 120);
    let idx = after;
    if (idx < 0) {
      for (let i = hits.length - 1; i >= 0; i--) if (!used.has(i) && hits[i]!.at < r.index) { idx = i; break; }
    }
    if (idx < 0) continue;
    used.add(idx);
    shapes.push({ kind: "circle", center: hits[idx]!.p, radiusNm: Math.round(radiusNm * 1000) / 1000 });
  }

  const rest = hits.map((h, i) => ({ h, i })).filter(({ i }) => !used.has(i));
  const areaWords = /BOUNDED|LATERAL LIMITS|POLYGON|AREA|ZONE|ZRT|ZIT|LIMITS/.test(text);
  const closed = rest.length >= 4 && same(rest[0]!.h.p, rest[rest.length - 1]!.h.p);
  if (rest.length >= 3 && (closed || areaWords)) {
    const pts = rest.map(({ h }) => h.p);
    if (closed) pts.pop();
    shapes.push({ kind: "polygon", points: pts });
  } else {
    rest.forEach(({ h }, k) => {
      const next = rest[k + 1]?.h.at ?? text.length;
      const tail = text.slice(h.end, Math.min(next, h.end + 160));
      shapes.push({ kind: "point", point: { ...h.p, ...heightsAfter(tail) } });
    });
  }

  if (shapes.length) return { shapes, source: "text" };

  const c = n.coordinates ? parseNotamCoord(n.coordinates) : undefined;
  const radius = n.radiusNm ?? 0;
  if (c && n.section !== "AD" && radius > 0 && radius <= 50 && /^[RWO]/.test(n.q.code23)) {
    return { shapes: [{ kind: "circle", center: c, radiusNm: radius }], source: "qline" };
  }
  return { shapes: [], source: "text" };
}

/** Bounding box of a geometry, to fit a map. */
export function geometryBounds(g: NotamGeometry): { south: number; west: number; north: number; east: number } | undefined {
  const pts: LatLon[] = [];
  for (const s of g.shapes) {
    if (s.kind === "point") pts.push(s.point);
    else if (s.kind === "polygon") pts.push(...s.points);
    else {
      const dLat = s.radiusNm / 60;
      const dLon = s.radiusNm / (60 * Math.max(0.1, Math.cos((s.center.lat * Math.PI) / 180)));
      pts.push({ lat: s.center.lat - dLat, lon: s.center.lon - dLon }, { lat: s.center.lat + dLat, lon: s.center.lon + dLon });
    }
  }
  if (!pts.length) return undefined;
  return {
    south: Math.min(...pts.map((p) => p.lat)),
    north: Math.max(...pts.map((p) => p.lat)),
    west: Math.min(...pts.map((p) => p.lon)),
    east: Math.max(...pts.map((p) => p.lon)),
  };
}

// ------------------------------------------------------------------- validity

export type NotamStatus = "active" | "upcoming" | "expired";

export interface NotamTiming {
  status: NotamStatus;
  /** Minutes until it starts (upcoming). */
  startsInMin?: number;
  /** Minutes until it ends (active or upcoming, not PERM). */
  endsInMin?: number;
  permanent: boolean;
  estimated: boolean;
  /** Has a schedule (item D): only active at certain times within the period. */
  scheduled: boolean;
}

export function notamTiming(n: Pick<Notam, "start" | "end" | "estimated" | "schedule">, nowMs = Date.now()): NotamTiming {
  const s = Date.parse(n.start);
  const e = n.end ? Date.parse(n.end) : Infinity;
  const status: NotamStatus = nowMs < s ? "upcoming" : nowMs > e ? "expired" : "active";
  const t: NotamTiming = { status, permanent: !n.end, estimated: n.estimated, scheduled: !!n.schedule?.trim() };
  if (status === "upcoming") t.startsInMin = Math.round((s - nowMs) / 60000);
  if (n.end && status !== "expired") t.endsInMin = Math.round((e - nowMs) / 60000);
  return t;
}

/** Does the NOTAM's validity period overlap [from, to]? */
export function notamOverlaps(n: Pick<Notam, "start" | "end">, fromIso: string, toIso: string): boolean {
  const s = Date.parse(n.start);
  const e = n.end ? Date.parse(n.end) : Infinity;
  return s <= Date.parse(toIso) && e >= Date.parse(fromIso);
}

/** "3 h", "2 j 4 h", "45 min" — compact duration in the given language. */
export function notamSpan(min: number, lang: "fr" | "en" | "es" | "de" = "en"): string {
  const d = lang === "fr" ? "j" : lang === "de" ? "T" : "d";
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return m % 60 && h < 10 ? `${h} h ${String(m % 60).padStart(2, "0")}` : `${h} h`;
  const days = Math.floor(h / 24);
  if (days >= 60) return `${Math.round(days / 30)} ${lang === "fr" ? "mois" : lang === "de" ? "Mon." : lang === "es" ? "meses" : "mo"}`;
  return h % 24 ? `${days} ${d} ${h % 24} h` : `${days} ${d}`;
}

const DAYS: Record<string, Record<string, string>> = {
  fr: { MON: "lun", TUE: "mar", WED: "mer", THU: "jeu", FRI: "ven", SAT: "sam", SUN: "dim", DAILY: "tous les jours", EXC: "sauf", "SR-SS": "jour (lever–coucher)", "SS-SR": "nuit (coucher–lever)", HOL: "jours fériés", AND: "et" },
  es: { MON: "lun", TUE: "mar", WED: "mié", THU: "jue", FRI: "vie", SAT: "sáb", SUN: "dom", DAILY: "a diario", EXC: "excepto", "SR-SS": "día (orto–ocaso)", "SS-SR": "noche (ocaso–orto)", HOL: "festivos", AND: "y" },
  de: { MON: "Mo", TUE: "Di", WED: "Mi", THU: "Do", FRI: "Fr", SAT: "Sa", SUN: "So", DAILY: "täglich", EXC: "außer", "SR-SS": "Tag (SR–SS)", "SS-SR": "Nacht (SS–SR)", HOL: "Feiertage", AND: "und" },
  en: { MON: "Mon", TUE: "Tue", WED: "Wed", THU: "Thu", FRI: "Fri", SAT: "Sat", SUN: "Sun", DAILY: "daily", EXC: "except", "SR-SS": "day (sunrise–sunset)", "SS-SR": "night (sunset–sunrise)", HOL: "holidays", AND: "and" },
};

/**
 * Item D made easier to read: "DAILY 2300-0530" → "tous les jours 23:00–05:30 UTC".
 * The original stays available next to it.
 */
export function notamScheduleText(itemD: string, lang: "fr" | "en" | "es" | "de" = "en"): string {
  const dict = DAYS[lang] ?? DAYS.en!;
  let s = itemD.replace(/\s+/g, " ").trim();
  s = s.replace(/\b(SR-SS|SS-SR)\b/g, (k) => dict[k]!);
  s = s.replace(/\b([01]\d|2[0-4])([0-5]\d)-([01]\d|2[0-4])([0-5]\d)\b/g, "$1:$2–$3:$4");
  s = s.replace(/\b(MON|TUE|WED|THU|FRI|SAT|SUN)-(MON|TUE|WED|THU|FRI|SAT|SUN)\b/g, "$1–$2");
  s = s.replace(/\b(MON|TUE|WED|THU|FRI|SAT|SUN|DAILY|EXC|HOL|AND)\b/g, (k) => dict[k]!);
  return /\d:\d\d/.test(s) && !/UTC/.test(s) ? `${s} UTC` : s;
}

// ----------------------------------------------------------------- importance

export type NotamImportance = "critical" | "high" | "normal" | "low";

const CLOSED = new Set(["LC", "AS", "AU", "LB"]);

/**
 * How much a NOTAM matters to a crew, from its Q-code (ICAO Doc 8126):
 * runway, aerodrome or ILS closed or unserviceable first, then obstacles,
 * movement area, lighting, procedures and airspace; information last.
 */
export function notamImportance(n: Pick<Notam, "q" | "text">): NotamImportance {
  const c = n.q.code23.toUpperCase();
  const k = n.q.code45.toUpperCase();
  const first = c[0] ?? "";
  // A trigger NOTAM only announces an AIP change published elsewhere (code TT).
  if (c === "XX" || k === "TT" || /^\s*(TRIGGER NOTAM|NOTAM TRIGGER)\b/.test(n.text.toUpperCase())) return "low";
  if ((c === "MR" || c === "FA" || c === "MD") && CLOSED.has(k)) return "critical";
  if (first === "I" && CLOSED.has(k)) return "critical";
  if (c === "FA" && k === "AH") return "high";
  if (first === "O" && (c === "OB" || c === "OL")) return "high";
  if (first === "M" || first === "I") return "high";
  if (first === "L" && CLOSED.has(k)) return "high";
  if (first === "N" && CLOSED.has(k)) return "high";
  if (first === "P" && (c === "PI" || c === "PD" || c === "PA" || c === "PU" || c === "PH" || c === "PO")) return "high";
  if (first === "R" || first === "W") return "normal";
  if (k === "XX" && first === "F") return "low";
  return "normal";
}

const RANK: Record<NotamImportance, number> = { critical: 0, high: 1, normal: 2, low: 3 };

/** Most important first, then the soonest to start. */
export function sortNotams<T extends Notam>(list: T[]): T[] {
  return [...list].sort(
    (a, b) => RANK[notamImportance(a)] - RANK[notamImportance(b)] || Date.parse(a.start) - Date.parse(b.start) || a.ref.localeCompare(b.ref),
  );
}

/** Vertical limits as written for pilots: "SFC – FL095", "GND – 400 ft". */
export function notamLevels(n: Pick<Notam, "q" | "lowerLimit" | "upperLimit">): string | undefined {
  if (n.lowerLimit || n.upperLimit) return `${n.lowerLimit ?? "SFC"} – ${n.upperLimit ?? "UNL"}`;
  const { lower, upper } = n.q;
  if (lower === 0 && upper === 999) return undefined;
  const fl = (v: number) => (v === 0 ? "SFC" : v === 999 ? "UNL" : `FL${String(v).padStart(3, "0")}`);
  return `${fl(lower)} – ${fl(upper)}`;
}

// ------------------------------------------------------------- normalisation

interface SofiaNotam {
  id: string;
  series?: string;
  number?: number;
  year?: number;
  type?: string;
  referredSeries?: string;
  referredNumber?: number;
  referredYear?: number;
  qLine: NotamQLine;
  coordinates?: string;
  radius?: number;
  itemA?: string;
  itemD?: string;
  itemE?: string;
  itemF?: string;
  itemG?: string;
  startValidity?: string;
  endValidity?: string;
  estimation?: string;
  pibSection?: string;
  sectionCode?: string;
  multiLanguage?: { itemE?: string };
}

const ref = (s?: string, n?: number, y?: number) =>
  s && n != null && y != null ? `${s}${String(n).padStart(4, "0")}/${String(y).padStart(2, "0")}` : undefined;

/** Turn one SIA (SOFIA-Briefing) NOTAM object into a Notam. */
export function fromSofiaNotam(o: SofiaNotam, role: NotamRole, category?: string): Notam | undefined {
  if (!o?.qLine || !o.startValidity) return undefined;
  const end = o.endValidity && o.endValidity !== "PERM" ? o.endValidity : null;
  const section = (o.pibSection === "AD" || o.pibSection === "WAR" ? o.pibSection : "FIR") as NotamSection;
  const n: Notam = {
    id: String(o.id),
    ref: ref(o.series, o.number, o.year) ?? String(o.id),
    type: (o.type === "R" || o.type === "C" ? o.type : "N") as Notam["type"],
    location: (o.itemA ?? o.sectionCode ?? o.qLine.fir ?? "").trim(),
    section,
    role,
    q: o.qLine,
    start: o.startValidity,
    end,
    estimated: !!o.estimation && o.estimation.toUpperCase() === "EST",
    text: (o.itemE ?? "").trim(),
  };
  if (category) n.category = category;
  if (o.type === "R" || o.type === "C") {
    const r = ref(o.referredSeries, o.referredNumber, o.referredYear);
    if (r) n.replaces = r;
  }
  if (o.coordinates) n.coordinates = o.coordinates;
  if (o.radius != null) n.radiusNm = o.radius;
  if (o.itemD?.trim()) n.schedule = o.itemD.trim();
  if (o.itemF?.trim()) n.lowerLimit = o.itemF.trim();
  if (o.itemG?.trim()) n.upperLimit = o.itemG.trim();
  const fr = o.multiLanguage?.itemE?.trim();
  if (fr && fr !== n.text) n.textFr = fr;
  return n;
}

export interface NotamAerodrome {
  icao: string;
  name?: string;
  role: NotamRole;
}

export interface NotamBulletin {
  /** SIA bulletin id, issue and production time (to cite the source). */
  pibUid?: string;
  issued?: string;
  validFrom?: string;
  validTo?: string;
  aerodromes: NotamAerodrome[];
  notams: Notam[];
}

/** Normalise a SOFIA-Briefing route bulletin (status.message, parsed). */
export function fromSofiaRoutePib(d: Record<string, unknown>): NotamBulletin {
  const list = (d.listnotams ?? {}) as Record<string, unknown>;
  const notams = new Map<string, Notam>();
  const aerodromes: NotamAerodrome[] = [];

  const walk = (o: unknown, role: NotamRole, category?: string) => {
    if (Array.isArray(o)) return o.forEach((v) => walk(v, role, category));
    if (!o || typeof o !== "object") return;
    const rec = o as Record<string, unknown>;
    if ("qLine" in rec) {
      const n = fromSofiaNotam(rec as unknown as SofiaNotam, role, category);
      if (n && !notams.has(n.id)) notams.set(n.id, n);
      return;
    }
    for (const [k, v] of Object.entries(rec)) {
      if (k === "code" || k === "name") continue;
      // The category is the first key on the way down that holds a list.
      walk(v, role, category ?? (Array.isArray(v) ? k : undefined));
    }
  };

  const ad = (o: unknown, role: NotamRole) => {
    const items = Array.isArray(o) ? o : o ? [o] : [];
    for (const it of items) {
      const r = it as Record<string, unknown>;
      if (typeof r?.code === "string") aerodromes.push({ icao: r.code, name: typeof r.name === "string" ? r.name : undefined, role });
      walk(it, role);
    }
  };
  ad(list.ADDep, "dep");
  ad(list.ADDes, "dest");
  ad(list.ADDeg, "alt");
  ad(list.ADSur, "enroute");
  walk(list.FIR, "enroute");
  walk(list.Other, "other");

  const s = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : undefined);
  return { pibUid: s("pibUid"), issued: s("issued"), validFrom: s("validFrom"), validTo: s("validTo"), aerodromes, notams: [...notams.values()] };
}
