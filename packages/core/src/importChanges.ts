import type { Flight } from "./types";
import { formatDuration } from "./time";
import { crewOf } from "./crewStats";

/*
 * What an import is about to write, said before the pilot confirms: how many flights get a pilot-flying mark, a PIC
 * or SIC name, IFR time… Worked out from the flights themselves (as they are and as they will be saved), so the
 * list always says exactly what is saved.
 */

type Texts = readonly [en: string, fr: string, de: string, es: string];
const LANGS = ["en", "fr", "de", "es"];

const MINUTES = [
  ["picMin", ["PIC time", "Temps PIC", "PIC-Zeit", "Tiempo PIC"]],
  ["copilotMin", ["SIC time", "Temps SIC", "SIC-Zeit", "Tiempo SIC"]],
  ["picusMin", ["PICUS time", "Temps PICUS", "PICUS-Zeit", "Tiempo PICUS"]],
  ["dualMin", ["Dual time", "Double commande", "Schulungszeit", "Doble mando"]],
  ["instructorMin", ["Instructor time", "Temps instructeur", "Lehrberechtigtenzeit", "Tiempo de instructor"]],
  ["examinerMin", ["Examiner time", "Temps examinateur", "Prüferzeit", "Tiempo de examinador"]],
  ["lifusMin", ["LIFUS", "LIFUS", "LIFUS", "LIFUS"]],
  ["multiPilotMin", ["Multi-pilot", "Multipilote", "Mehrpilotenbetrieb", "Multipiloto"]],
  ["singlePilotSeMin", ["Single-engine", "Monomoteur", "Einmotorig", "Monomotor"]],
  ["singlePilotMeMin", ["Multi-engine", "Multimoteur", "Mehrmotorig", "Multimotor"]],
  ["nightMin", ["Night", "Nuit", "Nacht", "Noche"]],
  ["ifrMin", ["IFR", "IFR", "IFR", "IFR"]],
  ["actualImcMin", ["Actual IMC", "IMC réel", "Tatsächliche IMC", "IMC real"]],
  ["xcMin", ["Cross-country", "Navigation (XC)", "Überland", "Travesía"]],
  ["fstdMin", ["Simulator", "Simulateur", "Simulator", "Simulador"]],
] as const satisfies readonly (readonly [keyof Flight, Texts])[];

const COUNTS = {
  pf: ["PF", "PF", "PF", "PF"],
  pm: ["PM", "PM", "PM", "PM"],
  picName: ["PIC names", "Noms de PIC", "PIC-Namen", "Nombres de PIC"],
  sic: ["SIC names", "Noms de SIC", "SIC-Namen", "Nombres de SIC"],
  student: ["Student names", "Noms d'élèves", "Namen der Schüler", "Nombres de alumnos"],
  other: ["Other crew", "Autres équipiers", "Weitere Besatzung", "Otros tripulantes"],
  takeoffs: ["Takeoffs", "Décollages", "Starts", "Despegues"],
  landings: ["Landings", "Atterrissages", "Landungen", "Aterrizajes"],
  times: ["Block times", "Horaires bloc", "Blockzeiten", "Horas de bloque"],
  flightNumber: ["Flight numbers", "Numéros de vol", "Flugnummern", "Números de vuelo"],
  registration: ["Registrations", "Immatriculations", "Kennzeichen", "Matrículas"],
  type: ["Aircraft types", "Types d'avion", "Flugzeugmuster", "Tipos de avión"],
  remarks: ["Remarks", "Remarques", "Bemerkungen", "Observaciones"],
} as const satisfies Record<string, Texts>;

/** What a new flight always has: nothing to tell the pilot about. */
const OBVIOUS = ["times", "flightNumber", "registration", "type", "remarks"];

export interface ImportChange {
  key: string;
  label: string;
  /** the flights concerned */
  flights: number;
  /** « +56:20 » for a time, « +12 » for takeoffs and landings */
  amount?: string;
}

const signed = (n: number, f: (n: number) => string) => `${n < 0 ? "−" : "+"}${f(Math.abs(n))}`;

/** Compares flights before (undefined: a new flight) and after the import. Lines with nothing are left out. */
export function importChanges(list: readonly { prev?: Flight; next: Flight }[], locale: string): ImportChange[] {
  const at = Math.max(0, LANGS.indexOf(locale));
  const n: Record<string, number> = {};
  const sum: Record<string, number> = {};
  const add = (key: string, by = 0) => {
    n[key] = (n[key] ?? 0) + 1;
    sum[key] = (sum[key] ?? 0) + by;
  };
  for (const { prev, next } of list) {
    for (const [k] of MINUTES) {
      const d = ((next[k] as number | undefined) || 0) - ((prev?.[k] as number | undefined) || 0);
      if (d) add(k, d);
    }
    // the pilot monitoring only exists with another pilot on board
    if (!next.isFstd && next.pilotFlying && !prev?.pilotFlying) add("pf");
    if (!next.isFstd && !next.pilotFlying && (prev ? prev.pilotFlying : next.multiPilotMin > 0)) add("pm");
    for (const [seat, key] of [["pic", "picName"], ["sic", "sic"], ["student", "student"], ["other", "other"]] as const) {
      const names = (f?: Flight) => (f ? crewOf(f).filter((c) => c.seat === seat).map((c) => c.name) : []);
      const had = names(prev);
      if (names(next).some((x) => !had.includes(x))) add(key);
    }
    const to = (f?: Flight) => (f?.takeoffsDay || 0) + (f?.takeoffsNight || 0);
    const ld = (f?: Flight) => (f?.landingsDay || 0) + (f?.landingsNight || 0);
    if (to(next) !== to(prev)) add("takeoffs", to(next) - to(prev));
    if (ld(next) !== ld(prev)) add("landings", ld(next) - ld(prev));
    if (!prev) continue;
    if ((next.outUtc ?? null) !== (prev.outUtc ?? null) || (next.inUtc ?? null) !== (prev.inUtc ?? null)) add("times");
    if (next.flightNumber && next.flightNumber !== prev.flightNumber) add("flightNumber");
    if (next.registration && next.registration !== prev.registration) add("registration");
    if (next.aircraftTypeIcao && next.aircraftTypeIcao !== prev.aircraftTypeIcao) add("type");
    if (next.remarks && next.remarks !== prev.remarks) add("remarks");
  }
  const count = (key: keyof typeof COUNTS): ImportChange[] =>
    n[key] ? [{ key, label: COUNTS[key][at]!, flights: n[key], ...(key === "takeoffs" || key === "landings" ? { amount: signed(sum[key]!, String) } : {}) }] : [];
  return [
    ...count("pf"),
    ...count("pm"),
    ...count("picName"),
    ...count("sic"),
    ...count("student"),
    ...count("other"),
    ...MINUTES.flatMap(([k, label]) => (n[k] ? [{ key: k, label: label[at]!, flights: n[k], amount: signed(sum[k]!, (m) => formatDuration(m)) }] : [])),
    ...count("takeoffs"),
    ...count("landings"),
    ...OBVIOUS.flatMap((k) => count(k as keyof typeof COUNTS)),
  ];
}
