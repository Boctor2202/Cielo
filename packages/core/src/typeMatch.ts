/**
 * The ICAO type designator behind an aircraft written as a name in a logbook file ("172, P172, R172, Skyhawk",
 * "TB20, Socata Trinidad", "EMB 500", "PA-46-600TP, Piper M600"). Exports of some logbook apps carry the
 * manufacturer's model list instead of the designator: without it, statistics by type and the CV would show
 * those strings.
 */

type TypeRef = { icao: string; manufacturer: string; model: string };

/** Names the reference list does not spell out (marketing names, sub-models). */
const ALIASES: Record<string, string[]> = {
  C680: ["680"],
  C68A: ["680A"],
  P46T: ["M500", "M600", "M700", "500TP", "600TP", "701TP", "MERIDIAN"],
  PA46: ["MALIBU", "MIRAGE", "M350"],
  TBM7: ["TBM700", "700A", "700B", "700C2"],
  TBM8: ["TBM850", "700N"],
  TBM9: ["TBM900", "TBM910", "TBM930", "TBM940", "TBM960", "900", "910", "930", "940", "960"],
  E50P: ["EMB500", "PHENOM100"],
  E55P: ["EMB505", "PHENOM300"],
  TWEN: ["P2010"],
  B737: ["737700", "BBJ"],
  B738: ["737800", "BBJ2"],
  // certification and full model names, as MyFlightbook and FAA logbooks write them
  SIRA: ["P2002JF"],
  BCS1: ["BD5001A10"],
  BCS3: ["BD5001A11"],
  CRJ2: ["CL6002B19"],
  CRJ7: ["CL6002C10"],
  CRJ9: ["CL6002D24"],
  CRJX: ["CL6002E25"],
};

/** Other codes for a type of the list: the official designator where the list has its everyday name, a common slip. */
const SAME: Record<string, string> = { TRIN: "TB20", TOBA: "TB10", CP10: "CAP2", F900: "FA900", DA7X: "FA7X", DA8X: "FA8X", DA50X: "FA50", AS21: "ASK21", P06T: "TECN2", A210: "AAT3", K100: "KODI" };

/** The 525 family written with its everyday name ("C525 M2", "CE-525B CJ3"): each has a designator of its own. */
function citation525(text: string): string | undefined {
  const up = text.toUpperCase();
  if (!/(^|[^A-Z0-9])(C|CE|CE-)?525[ABC]?(?![A-Z0-9])/.test(up)) return undefined;
  const codes = new Set<string>();
  if (/\bM2\b/.test(up)) codes.add("C25M");
  for (const [n, c] of [["2", "C25A"], ["3", "C25B"], ["4", "C25C"]] as const) if (new RegExp(`\\bCJ-?${n}\\+?(?![A-Z0-9])`).test(up)) codes.add(c);
  for (const l of ["A", "B", "C"]) if (new RegExp(`525${l}(?![A-Z0-9])`).test(up)) codes.add(`C25${l}`);
  return codes.size === 1 && !/\bCJ-?1/.test(up) ? [...codes][0] : undefined;
}

/**
 * Words of a name: each word, its hyphen-free and space-free forms, its parts, and (for the logbook's text) a
 * number without its suffix letter ("340A" is a 340).
 */
function words(s: string, bare = false): Set<string> {
  const out = new Set<string>();
  const up = s.toUpperCase();
  for (const part of up.split(/[,/;()]+/)) {
    const compact = part.replace(/[^A-Z0-9]/g, "");
    if (compact.length >= 3) out.add(compact);
    for (const w of part.split(/\s+/).filter(Boolean)) {
      const c = w.replace(/[^A-Z0-9]/g, "");
      if (c) out.add(c);
      for (const p of w.split(/[^A-Z0-9]+/).filter(Boolean)) {
        out.add(p);
        const n = bare ? /^(\d{3,})[A-Z]{1,2}$/.exec(p)?.[1] : undefined;
        if (n) out.add(n);
      }
    }
  }
  // letters alone (C, B, XP) say nothing about a type
  for (const w of [...out]) if (w.length < 2 || (/^[A-Z]+$/.test(w) && w.length < 3)) out.delete(w);
  return out;
}

/**
 * @param prefer designators the pilot already flies: when the name fits several types equally ("900": TBM 900,
 * Falcon 900, CRJ-900), the one in this set
 */
export function typeFromText(text: string | null | undefined, types: TypeRef[], prefer?: Set<string>): string | undefined {
  if (!text?.trim()) return undefined;
  const byIcao = new Map(types.map((t) => [t.icao.toUpperCase(), t.icao]));
  const exact = byIcao.get(text.trim().toUpperCase());
  if (exact) return exact;
  const same = byIcao.get(SAME[text.trim().toUpperCase()] ?? "");
  if (same) return same;
  const cj = byIcao.get(citation525(text) ?? "");
  if (cj) return cj;
  const w = words(text, true);
  // a designator written among the names ("TB20, Socata Trinidad", "DA-42 TwinStar", "SR-22")
  for (const x of w) if (byIcao.has(x) && /\d/.test(x)) return byIcao.get(x);
  let best: { icao: string; score: number; strong: boolean } | undefined;
  let tied: string[] = [];
  for (const t of types) {
    const tw = words(`${t.manufacturer} ${t.model} ${(ALIASES[t.icao] ?? []).join(" ")}`);
    let score = 0;
    let strong = false;
    for (const x of tw) {
      if (!w.has(x)) continue;
      score += x.length;
      // longer shared words weigh more ("EMB500" over "500"); a model number (172, 960, DR400) points at a
      // type, a manufacturer alone does not
      if (/\d/.test(x) && x.length >= 3) strong = true;
    }
    if (!strong || score === 0) continue;
    if (!best || score > best.score) {
      best = { icao: t.icao, score, strong };
      tied = [t.icao];
    } else if (score === best.score && !tied.includes(t.icao)) tied.push(t.icao);
  }
  if (!best) return undefined;
  if (tied.length === 1) return best.icao;
  const mine = tied.filter((x) => prefer?.has(x));
  return mine.length === 1 ? mine[0] : undefined;
}

/**
 * Flights and aircraft whose type is a name instead of a designator, or is missing: the designator and model each
 * should carry. A missing type comes from the model written on the flight, else from the aircraft's record, else
 * from the other flights of the same registration when they all agree. Signed flights are left as signed.
 */
export function retypeLogbook<
  F extends { id: string; aircraftTypeIcao?: string | null; aircraftModel?: string | null; registration?: string | null; signatureId?: string | null; deletedAt?: string | null; isFstd?: boolean },
  A extends { id: string; aircraftTypeId: string; registration?: string; deletedAt?: string | null },
>(flights: F[], aircraft: A[], types: (TypeRef & { id?: string })[]): { flights: { id: string; icao: string; model: string }[]; aircraft: { id: string; typeId: string }[] } {
  const byCode = new Map(types.map((t) => [t.icao.toUpperCase(), t]));
  const byId = new Map(types.flatMap((t) => (t.id ? [[t.id, t] as const] : [])));
  // the types the logbook already shows (known designators and names that resolve alone) settle the ambiguous names
  const prefer = new Set<string>();
  for (const f of flights) {
    const raw = f.aircraftTypeIcao?.trim();
    // a simulator session says nothing about the aircraft flown
    if (!raw || f.deletedAt || f.isFstd) continue;
    const x = byCode.get(raw.toUpperCase())?.icao ?? typeFromText(raw, types);
    if (x) prefer.add(x);
  }
  const memo = new Map<string, string | undefined>();
  const resolve = (raw: string) => {
    if (!memo.has(raw)) memo.set(raw, typeFromText(raw, types, prefer));
    return memo.get(raw);
  };
  /** the type written on a flight, by designator or name */
  const own = (f: F) => {
    const raw = f.aircraftTypeIcao?.trim();
    return raw ? (byCode.get(raw.toUpperCase())?.icao ?? resolve(raw)) : f.aircraftModel?.trim() ? resolve(f.aircraftModel.trim()) : undefined;
  };
  const norm = (r?: string | null) => (r ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  // by registration: what its flights say (null once they disagree), then what its record says, which wins
  const flown = new Map<string, string | null>();
  for (const f of flights) {
    const k = norm(f.registration);
    const x = !f.deletedAt && !f.isFstd && k ? own(f) : undefined;
    if (x) flown.set(k, flown.has(k) && flown.get(k) !== x ? null : x);
  }
  const outA: { id: string; typeId: string }[] = [];
  const recorded = new Map<string, string>();
  for (const a of aircraft) {
    if (a.deletedAt) continue;
    const k = norm(a.registration);
    const raw = /^ref-(.*)$/.exec(a.aircraftTypeId)?.[1]?.trim();
    const known = byId.get(a.aircraftTypeId)?.icao ?? (raw ? byCode.get(raw.toUpperCase())?.icao : undefined);
    if (known) {
      if (k) recorded.set(k, known);
      continue;
    }
    if (raw === undefined) continue;
    const icao = (raw && raw !== "UNKN" ? resolve(raw) : undefined) ?? (k ? flown.get(k) : undefined);
    if (!icao) continue;
    outA.push({ id: a.id, typeId: byCode.get(icao.toUpperCase())?.id ?? `ref-${icao}` });
    if (k) recorded.set(k, icao);
  }
  const outF: { id: string; icao: string; model: string }[] = [];
  for (const f of flights) {
    const raw = f.aircraftTypeIcao?.trim();
    if (f.deletedAt || f.signatureId || (raw && byCode.has(raw.toUpperCase()))) continue;
    const k = norm(f.registration);
    // a simulator session without a type stays so: its registration is a device, not an aircraft
    const icao = own(f) ?? (!raw && !f.isFstd && k ? (recorded.get(k) ?? flown.get(k)) : undefined);
    const t = icao ? byCode.get(icao.toUpperCase()) : undefined;
    if (t && (raw || !f.isFstd)) outF.push({ id: f.id, icao: t.icao, model: `${t.manufacturer} ${t.model}` });
  }
  return { flights: outF, aircraft: outA };
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const squeeze = (s: string) => plain(s).replace(/[^A-Z0-9]/g, "");

/**
 * Aircraft types for what a pilot types: the ICAO code, the name on the nose ("Latitude"), the maker's model
 * ("680A", "737-800") or the type rating ("C680A"), in any order and with or without hyphens. Best first.
 */
export function searchAircraftTypes<T extends TypeRef & { classOrTypeRating?: string; deletedAt?: string | null }>(types: readonly T[], query: string, limit = 8): T[] {
  const words = plain(query).split(/\s+/).map(squeeze).filter(Boolean);
  const whole = squeeze(query);
  if (!whole) return [];
  const ranked: { t: T; rank: number }[] = [];
  for (const t of types) {
    if (t.deletedAt) continue;
    const icao = squeeze(t.icao);
    const rating = squeeze(t.classOrTypeRating ?? "");
    const names = [t.manufacturer, t.model, ...(ALIASES[t.icao] ?? [])];
    const hay = [icao, rating, ...names.map(squeeze)].join(" ");
    const starts = [icao, ...names.flatMap((n) => [squeeze(n), ...plain(n).split(/[^A-Z0-9]+/)])];
    let rank: number;
    if (icao === whole) rank = 0;
    else if (rating === whole) rank = 1;
    else if (icao.startsWith(whole)) rank = 2;
    else if (words.every((w) => starts.some((x) => x.startsWith(w)))) rank = 3;
    else if (words.every((w) => hay.includes(w)) || hay.includes(whole)) rank = 4;
    else continue;
    ranked.push({ t, rank });
  }
  return ranked.sort((a, b) => a.rank - b.rank || a.t.icao.localeCompare(b.t.icao)).slice(0, limit).map((x) => x.t);
}

/** The name behind a code ("C68A" → "Cessna Citation Latitude"), undefined for a code the list does not know. */
export function aircraftTypeName(types: readonly TypeRef[] | undefined, icao: string): string | undefined {
  const t = types?.find((x) => x.icao.toUpperCase() === icao.trim().toUpperCase());
  return t && `${t.manufacturer} ${t.model}`.trim();
}
