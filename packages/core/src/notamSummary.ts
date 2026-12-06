// A short title for a NOTAM, in the pilot's language, from its Q-code and text:
// "Piste 16L/34R fermée", "ILS RWY 34L hors service", "Grue · 178 ft sol · 279 ft alt.".
// The full text always stays next to it: the title is only a reading aid.

import { notamGeometry, obstacleHeightsFromText, type Notam } from "./notam";

type Lang = "fr" | "en" | "es" | "de";
type Gender = "m" | "f";

/** Subject of the Q-code (letters 2–3), with its grammatical gender in French and Spanish. */
const SUBJECT: Record<string, { fr: string; en: string; es: string; de: string; g: Gender; gEs?: Gender; pl?: boolean }> = {
  MR: { fr: "Piste", en: "Runway", es: "Pista", de: "Piste", g: "f" },
  MX: { fr: "Taxiway", en: "Taxiway", es: "Calle de rodaje", de: "Rollweg", g: "m", gEs: "f" },
  MA: { fr: "Aire de mouvement", en: "Movement area", es: "Área de movimiento", de: "Bewegungsfläche", g: "f" },
  MN: { fr: "Aire de trafic", en: "Apron", es: "Plataforma", de: "Vorfeld", g: "f" },
  MP: { fr: "Poste de stationnement", en: "Aircraft stand", es: "Puesto de estacionamiento", de: "Abstellposition", g: "m" },
  MD: { fr: "Distances déclarées", en: "Declared distances", es: "Distancias declaradas", de: "Erklärte Strecken", g: "f", pl: true },
  MT: { fr: "Seuil", en: "Threshold", es: "Umbral", de: "Schwelle", g: "m" },
  MS: { fr: "Bande de piste", en: "Runway strip", es: "Franja de pista", de: "Streifen", g: "f" },
  FA: { fr: "Aérodrome", en: "Aerodrome", es: "Aeródromo", de: "Flugplatz", g: "m" },
  FT: { fr: "RVR", en: "RVR", es: "RVR", de: "RVR", g: "f", gEs: "m" },
  FU: { fr: "Carburant", en: "Fuel", es: "Combustible", de: "Treibstoff", g: "m" },
  FM: { fr: "Service météo", en: "Met service", es: "Servicio meteorológico", de: "Wetterdienst", g: "m" },
  IC: { fr: "ILS", en: "ILS", es: "ILS", de: "ILS", g: "m" },
  IL: { fr: "Localizer", en: "Localizer", es: "Localizador", de: "Landekurssender", g: "m" },
  IG: { fr: "Glide", en: "Glide path", es: "Senda de planeo", de: "Gleitweg", g: "m", gEs: "f" },
  ID: { fr: "DME de l'ILS", en: "ILS DME", es: "DME del ILS", de: "ILS-DME", g: "m" },
  IM: { fr: "Middle marker", en: "Middle marker", es: "Radiobaliza intermedia", de: "Mittelmarker", g: "m", gEs: "f" },
  IO: { fr: "Outer marker", en: "Outer marker", es: "Radiobaliza exterior", de: "Voreinflugzeichen", g: "m", gEs: "f" },
  IS: { fr: "ILS", en: "ILS", es: "ILS", de: "ILS", g: "m" },
  NV: { fr: "VOR", en: "VOR", es: "VOR", de: "VOR", g: "m" },
  ND: { fr: "DME", en: "DME", es: "DME", de: "DME", g: "m" },
  NB: { fr: "NDB", en: "NDB", es: "NDB", de: "NDB", g: "m" },
  NT: { fr: "VORTAC", en: "VORTAC", es: "VORTAC", de: "VORTAC", g: "m" },
  NM: { fr: "VOR/DME", en: "VOR/DME", es: "VOR/DME", de: "VOR/DME", g: "m" },
  PI: { fr: "Approche aux instruments", en: "Instrument approach", es: "Aproximación por instrumentos", de: "Instrumentenanflug", g: "f", gEs: "f" },
  PD: { fr: "Départ (SID)", en: "Departure (SID)", es: "Salida (SID)", de: "Abflug (SID)", g: "m", gEs: "f" },
  PA: { fr: "Arrivée (STAR)", en: "Arrival (STAR)", es: "Llegada (STAR)", de: "Anflug (STAR)", g: "f" },
  PU: { fr: "Approche interrompue", en: "Missed approach", es: "Aproximación frustrada", de: "Fehlanflug", g: "f" },
  PH: { fr: "Attente", en: "Holding", es: "Espera", de: "Warteverfahren", g: "f" },
  PO: { fr: "Altitude de franchissement d'obstacles", en: "Obstacle clearance altitude", es: "Altitud de franqueamiento de obstáculos", de: "Hindernisfreihöhe", g: "f" },
  AA: { fr: "Altitudes minimales", en: "Minimum altitudes", es: "Altitudes mínimas", de: "Mindesthöhen", g: "f", pl: true },
  LR: { fr: "Balisage de piste", en: "Runway lights", es: "Luces de pista", de: "Pistenbefeuerung", g: "m", gEs: "f" },
  LA: { fr: "Rampe d'approche", en: "Approach lights", es: "Luces de aproximación", de: "Anflugbefeuerung", g: "f" },
  LC: { fr: "Feux d'axe de piste", en: "Runway centreline lights", es: "Luces de eje de pista", de: "Mittellinienbefeuerung", g: "m", gEs: "f", pl: true },
  LE: { fr: "Feux de bord de piste", en: "Runway edge lights", es: "Luces de borde de pista", de: "Randbefeuerung", g: "m", gEs: "f", pl: true },
  LT: { fr: "Feux de seuil", en: "Threshold lights", es: "Luces de umbral", de: "Schwellenbefeuerung", g: "m", gEs: "f", pl: true },
  LX: { fr: "Balisage de taxiway", en: "Taxiway lights", es: "Luces de calle de rodaje", de: "Rollwegbefeuerung", g: "m", gEs: "f" },
  LP: { fr: "PAPI", en: "PAPI", es: "PAPI", de: "PAPI", g: "m" },
  LB: { fr: "Phare d'aérodrome", en: "Aerodrome beacon", es: "Faro de aeródromo", de: "Flugplatzleuchtfeuer", g: "m" },
  OL: { fr: "Balisage d'obstacle", en: "Obstacle lights", es: "Luces de obstáculo", de: "Hindernisbefeuerung", g: "m", gEs: "f" },
  RT: { fr: "Zone réglementée temporaire", en: "Temporary restricted area", es: "Zona restringida temporal", de: "Zeitweiliges Flugbeschränkungsgebiet", g: "f", gEs: "f" },
  RR: { fr: "Zone réglementée", en: "Restricted area", es: "Zona restringida", de: "Flugbeschränkungsgebiet", g: "f", gEs: "f" },
  RD: { fr: "Zone dangereuse", en: "Danger area", es: "Zona peligrosa", de: "Gefahrengebiet", g: "f", gEs: "f" },
  RP: { fr: "Zone interdite", en: "Prohibited area", es: "Zona prohibida", de: "Luftsperrgebiet", g: "f", gEs: "f" },
  RA: { fr: "Espace réservé", en: "Reserved airspace", es: "Espacio aéreo reservado", de: "Reservierter Luftraum", g: "m" },
  RM: { fr: "Zone militaire", en: "Military area", es: "Zona militar", de: "Militärisches Gebiet", g: "f", gEs: "f" },
  WU: { fr: "Drones", en: "Drones", es: "Drones", de: "Drohnen", g: "m", pl: true },
  WP: { fr: "Parachutage", en: "Parachuting", es: "Paracaidismo", de: "Fallschirmsprung", g: "m" },
  WE: { fr: "Exercice militaire", en: "Military exercise", es: "Ejercicio militar", de: "Militärübung", g: "m" },
  WM: { fr: "Tirs", en: "Firing", es: "Tiro", de: "Schießen", g: "m" },
  WB: { fr: "Voltige", en: "Aerobatics", es: "Acrobacia", de: "Kunstflug", g: "f", gEs: "f" },
  WA: { fr: "Meeting aérien", en: "Air display", es: "Exhibición aérea", de: "Flugschau", g: "m", gEs: "f" },
  GW: { fr: "GNSS (zone étendue)", en: "GNSS (area-wide)", es: "GNSS (zona amplia)", de: "GNSS (großräumig)", g: "m" },
  GA: { fr: "GNSS (aérodrome)", en: "GNSS (aerodrome)", es: "GNSS (aeródromo)", de: "GNSS (Flugplatz)", g: "m" },
  SF: { fr: "AFIS", en: "AFIS", es: "AFIS", de: "AFIS", g: "m" },
  ST: { fr: "Tour de contrôle", en: "Tower", es: "Torre de control", de: "Kontrollturm", g: "f", gEs: "f" },
  SA: { fr: "ATIS", en: "ATIS", es: "ATIS", de: "ATIS", g: "m" },
  SP: { fr: "Contrôle d'approche", en: "Approach control", es: "Control de aproximación", de: "Anflugkontrolle", g: "m" },
  SC: { fr: "Contrôle régional", en: "Area control", es: "Control de área", de: "Bezirkskontrolle", g: "m" },
};

/** Condition of the Q-code (letters 4–5): masculine and feminine in French and Spanish. */
const CONDITION: Record<string, { fr: [string, string]; en: string; es: [string, string]; de: string }> = {
  LC: { fr: ["fermé", "fermée"], en: "closed", es: ["cerrado", "cerrada"], de: "gesperrt" },
  AS: { fr: ["hors service", "hors service"], en: "unserviceable", es: ["fuera de servicio", "fuera de servicio"], de: "außer Betrieb" },
  AU: { fr: ["non disponible", "non disponible"], en: "not available", es: ["no disponible", "no disponible"], de: "nicht verfügbar" },
  CH: { fr: ["modifié", "modifiée"], en: "changed", es: ["modificado", "modificada"], de: "geändert" },
  LT: { fr: ["limité", "limitée"], en: "limited", es: ["limitado", "limitada"], de: "eingeschränkt" },
  HW: { fr: ["en travaux", "en travaux"], en: "work in progress", es: ["en obras", "en obras"], de: "Bauarbeiten" },
  CA: { fr: ["activé", "activée"], en: "active", es: ["activado", "activada"], de: "aktiv" },
  CS: { fr: ["installé", "installée"], en: "installed", es: ["instalado", "instalada"], de: "eingerichtet" },
  AW: { fr: ["retiré", "retirée"], en: "withdrawn", es: ["retirado", "retirada"], de: "außer Dienst gestellt" },
  AH: { fr: ["horaires modifiés", "horaires modifiés"], en: "hours changed", es: ["horario modificado", "horario modificado"], de: "Betriebszeiten geändert" },
  LB: { fr: ["réservé aux appareils basés", "réservée aux appareils basés"], en: "reserved for based aircraft", es: ["reservado a aeronaves basadas", "reservada a aeronaves basadas"], de: "nur für stationierte Luftfahrzeuge" },
  HX: { fr: ["concentration d'oiseaux", "concentration d'oiseaux"], en: "concentration of birds", es: ["concentración de aves", "concentración de aves"], de: "Vogelkonzentration" },
  AC: { fr: ["en maintenance", "en maintenance"], en: "withdrawn for maintenance", es: ["en mantenimiento", "en mantenimiento"], de: "in Wartung" },
  AL: { fr: ["en service avec limitations", "en service avec limitations"], en: "operative with limitations", es: ["operativo con limitaciones", "operativa con limitaciones"], de: "mit Einschränkungen in Betrieb" },
  CF: { fr: ["fréquence modifiée", "fréquence modifiée"], en: "frequency changed", es: ["frecuencia modificada", "frecuencia modificada"], de: "Frequenz geändert" },
  LW: { fr: ["prévu", "prévue"], en: "will take place", es: ["previsto", "prevista"], de: "findet statt" },
  LP: { fr: ["interdit", "interdite"], en: "prohibited", es: ["prohibido", "prohibida"], de: "verboten" },
};

const OBSTACLE_KIND: [RegExp, Record<Lang, string>][] = [
  [/\b(WIND ?TURBINES?|EOLIENNES?|WINDMILLS?)\b/, { fr: "Éolienne", en: "Wind turbine", es: "Aerogenerador", de: "Windkraftanlage" }],
  [/\b(CRANES?|GRUES?)\b/, { fr: "Grue", en: "Crane", es: "Grúa", de: "Kran" }],
  [/\b(MASTS?|MATS?|ANTENNAS?|ANTENNES?)\b/, { fr: "Mât", en: "Mast", es: "Mástil", de: "Mast" }],
  [/\b(TREES?|ARBRES?)\b/, { fr: "Arbre", en: "Tree", es: "Árbol", de: "Baum" }],
  [/\b(CHIMNEYS?|CHEMINEES?)\b/, { fr: "Cheminée", en: "Chimney", es: "Chimenea", de: "Schornstein" }],
  [/\b(TOWERS?|TOURS?|PYLONS?)\b/, { fr: "Pylône", en: "Tower", es: "Torre", de: "Turm" }],
  [/\b(BALLOONS?|BALLONS?)\b/, { fr: "Ballon captif", en: "Tethered balloon", es: "Globo cautivo", de: "Fesselballon" }],
];
const BIRDS: Record<Lang, string> = { fr: "Concentration d'oiseaux", en: "Bird concentration", es: "Concentración de aves", de: "Vogelkonzentration" };
const OBSTACLE: Record<Lang, string> = { fr: "Obstacle", en: "Obstacle", es: "Obstáculo", de: "Hindernis" };
const AGL: Record<Lang, string> = { fr: "ft sol", en: "ft AGL", es: "ft AGL", de: "ft über Grund" };
const AMSL: Record<Lang, string> = { fr: "ft alt.", en: "ft AMSL", es: "ft AMSL", de: "ft MSL" };

/** The runway, taxiway or navaid a NOTAM is about, as written in it. */
function ident(code23: string, text: string): string | undefined {
  const rwy = text.match(/\b(?:RWY|RUNWAY|PISTE|QFU)\s*(\d{2}[LRC]?(?:\s*\/\s*\d{2}[LRC]?)?)\b/);
  if (code23 === "MR") return rwy?.[1]?.replace(/\s+/g, "");
  if (code23 === "MD" || code23 === "MT" || code23 === "MS") return rwy ? `RWY ${rwy[1]!.replace(/\s+/g, "")}` : undefined;
  if (code23 === "MX") return text.match(/\b(?:TWY|TAXIWAY)\s+'?([A-Z]{1,2}\d{0,2})'?/)?.[1];
  if (code23 === "MP") return text.match(/\bSTANDS?\s+'?(\d{1,3}[A-Z]?)'?/)?.[1] ?? text.match(/\bPOSTES?\s+'?(\d{1,3}[A-Z]?)'?/)?.[1];
  if (code23[0] === "I" || code23[0] === "L" || code23[0] === "P") return rwy ? `RWY ${rwy[1]!.replace(/\s+/g, "")}` : undefined;
  if (code23[0] === "N") return text.match(/'([A-Z]{2,3})'/)?.[1] ?? text.match(/\b(?:VOR|DME|NDB|VORTAC)\s+([A-Z]{2,3})\b/)?.[1];
  if (code23[0] === "R") return text.match(/\b(?:[A-Z]{2}-?[RDP]\s?\d{1,4}[A-Z]?)\b/)?.[0];
  return undefined;
}

/** The first sentence of the text, as written (NOTAM abbreviations read better in capitals), without references. */
function firstSentence(text: string): string {
  const s = text
    .replace(/\s+/g, " ")
    .replace(/\bREF\.? (AIP|SUP)\b.*$/i, "")
    .trim();
  const parts = s.split(/(?<=\.)\s|\s-\s/);
  let cut = parts[0] ?? s;
  if (cut.length < 25 && parts[1]) cut = `${cut} ${parts[1]}`;
  cut = cut.replace(/[.:;,\s-]+$/, "");
  return cut.length > 90 ? `${cut.slice(0, 87).replace(/\s+\S*$/, "")}…` : cut;
}

/** A short title for a NOTAM, in the pilot's language. */
export function notamSummary(n: Pick<Notam, "q" | "text" | "textFr"> & Partial<Notam>, lang: Lang = "en"): string {
  const c = n.q.code23.toUpperCase();
  const k = n.q.code45.toUpperCase();
  const text = n.text.toUpperCase();
  if (c === "OB") {
    const kind = OBSTACLE_KIND.find(([re]) => re.test(text))?.[1][lang] ?? OBSTACLE[lang];
    const g = notamGeometry({ ...(n as Notam), section: n.section ?? "AD" });
    const pt = g.shapes.find((s) => s.kind === "point" && (s.point.heightFt || s.point.elevationFt));
    const p = pt?.kind === "point" ? pt.point : undefined;
    const count = g.shapes.filter((s) => s.kind === "point").length;
    const h = { ...obstacleHeightsFromText(text), ...(p?.heightFt ? { heightFt: p.heightFt } : {}), ...(p?.elevationFt ? { elevationFt: p.elevationFt } : {}) };
    const parts = [count > 1 ? `${kind} ×${count}` : kind];
    if (h.heightFt) parts.push(`${h.heightFt} ${AGL[lang]}`);
    if (h.elevationFt) parts.push(`${h.elevationFt} ${AMSL[lang]}`);
    return parts.join(" · ");
  }
  if (k === "HX") return BIRDS[lang];
  // the Q-code of a procedure NOTAM is sometimes broader than its text: trust the text for arrival / approach
  const sc = c[0] === "P" && /\b(ARRIVEE|ARRIVAL|STAR)\b/.test(text) ? "PA" : c[0] === "P" && /\b(APPROCHE|APPROACH|APCH)\b/.test(text) && c !== "PU" ? "PI" : c;
  const subject = SUBJECT[sc];
  // "limited" or "with limitations" says little: the text says what is limited
  const cond = k === "LT" || k === "AL" ? undefined : CONDITION[k];
  if (subject && cond) {
    const id = ident(sc, text);
    // an instrument approach names its kind when the text does ("RNP RWY 25 APCH" → "RNP approach RWY 25")
    const kind = sc === "PI" ? text.match(/\b(RNP|RNAV|ILS|LOC|VOR|NDB|GLS|LPV|GNSS)\b/)?.[1] : undefined;
    const label = kind ? { fr: `Approche ${kind}`, en: `${kind} approach`, es: `Aproximación ${kind}`, de: `${kind}-Anflug` }[lang] : subject[lang];
    const name = `${label}${id ? ` ${id}` : ""}`;
    const fem = (lang === "es" ? (subject.gEs ?? subject.g) : subject.g) === "f";
    const state = lang === "fr" ? cond.fr[fem ? 1 : 0] : lang === "es" ? cond.es[fem ? 1 : 0] : cond[lang];
    // plural subjects agree in French and Spanish ("Distances déclarées modifiées"), single-word states only
    const agree = subject.pl && (lang === "fr" || lang === "es") && !/ /.test(state) && !/s$/.test(state) ? "s" : "";
    // a condition that is a noun phrase reads after a colon ("Contrôle régional : horaires modifiés")
    if (["AH", "CF"].includes(k)) return `${name}${lang === "fr" ? " :" : ":"} ${state}`;
    return `${name} ${state}${agree}`;
  }
  const body = lang === "fr" && n.textFr ? n.textFr : n.text;
  return firstSentence(body);
}

export type NotamTopic = "runway" | "approach" | "procedure" | "movement" | "obstacle" | "airspace" | "other";

/** What a NOTAM is about, for filters. */
export function notamTopic(n: Pick<Notam, "q">): NotamTopic {
  const c = n.q.code23.toUpperCase();
  if (c === "MR" || c === "MD" || c === "MT" || c === "MS" || c === "FA" || c[0] === "L") return "runway";
  if (c[0] === "I" || c[0] === "G" || c[0] === "N" || c === "PI" || c === "PU" || c === "PA") return "approach";
  if (c[0] === "P" || c === "AA") return "procedure";
  if (c[0] === "M") return "movement";
  if (c[0] === "O") return "obstacle";
  if (c[0] === "R" || c[0] === "W" || c[0] === "A") return "airspace";
  return "other";
}
