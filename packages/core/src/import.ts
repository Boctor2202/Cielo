import { parseDuration, parseClock } from "./time";
import type { FlightFormInput } from "./flight";
import type { PilotFunction } from "./types";
import { prepareLogbookTable, type LogbookApp } from "./importFormats";
import { tzOffsetMs } from "./ical";
import { isFstdNumber, normalizeRegistration } from "./registration";
import { inCommand, personKey } from "./crewStats";

/** Canonical import fields. */
export type ImportField =
  | "date" | "flightNumber" | "dep" | "arr" | "out" | "off" | "on" | "in" | "registration" | "type"
  | "function" | "picName" | "total" | "night" | "ifr" | "landingsDay" | "landingsNight" | "takeoffsDay"
  | "takeoffsNight" | "pic" | "picus" | "copilot" | "dual" | "instructor" | "multiPilot" | "singleEngine" | "multiEngine" | "xc"
  | "remarks" | "fstdType" | "fstdTime" | "pilotFlying" | "sicName" | "crew3Name" | "crew4Name" | "studentName" | "actualImc" | "lifus";

export const IMPORT_FIELDS: ImportField[] = [
  "date", "flightNumber", "dep", "arr", "out", "off", "on", "in", "registration", "type", "function", "picName",
  "total", "night", "ifr", "takeoffsDay", "takeoffsNight", "landingsDay", "landingsNight", "pic", "picus", "copilot", "dual",
  "instructor", "multiPilot", "singleEngine", "multiEngine", "xc", "remarks", "fstdType", "fstdTime", "pilotFlying",
  "sicName", "crew3Name", "crew4Name", "studentName", "actualImc", "lifus",
];

/** The other people on board, besides the pilot in command. */
export const CREW_FIELDS = ["sicName", "studentName", "crew3Name", "crew4Name"] as const satisfies readonly ImportField[];

/**
 * Header names seen in paper EASA/FAA logbooks (two-row headers are merged: "Departure" + "Place"), and in the
 * exports of the usual logbook apps (LogTen, ForeFlight, mccPILOTLOG, Flylog, CrewLounge, Logbook Pro…).
 * Matched on whole words after normalisation (accents, case, camelCase and punctuation removed).
 */
const SYNONYMS: Record<ImportField, string[]> = {
  date: ["date", "flight date", "date utc", "date du vol", "jour", "dato", "datum", "fecha", "data", "day"],
  flightNumber: ["flight number", "flight no", "flight nr", "flight num", "flight #", "flt no", "flt", "flight", "n vol", "no vol", "numero de vol", "numero vol", "vol", "callsign", "call sign", "indicatif"],
  dep: ["from", "dep", "departure", "departure place", "dep place", "dep airport", "dep code", "dep icao", "depart", "lieu de depart", "depart lieu", "origin", "orig", "aeroport depart", "airport from", "dep apt", "place of departure"],
  arr: ["to", "arr", "arrival", "arrival place", "arr place", "arr airport", "arr code", "arr icao", "arrivee", "lieu d arrivee", "arrivee lieu", "destination", "dest", "aeroport arrivee", "airport to", "arr apt", "place of arrival"],
  out: ["out", "block start", "time block start", "start block", "block out", "time out block", "time out", "off block", "offblock", "block off", "blocks off", "chocks off", "departure time", "dep time", "departure time utc", "dep time utc", "heure depart", "heure de depart", "depart heure", "std", "atd", "aobt", "start"],
  off: ["off", "time takeoff", "takeoff time utc", "time off", "takeoff", "take off", "takeoff time", "t o", "airborne", "decollage", "heure decollage", "wheels up", "atot"],
  on: ["on", "time landing", "landing time utc", "time on", "landing time", "ldg time", "touchdown", "atterrissage", "heure atterrissage", "wheels down", "aldt"],
  in: ["in", "block end", "time block end", "end block", "block in", "time in", "on block", "onblock", "block on", "blocks on", "chocks on", "arrival time", "arr time", "arrival time utc", "arr time utc", "heure arrivee", "heure d arrivee", "arrivee heure", "sta", "ata", "aibt", "stop"],
  registration: ["registration", "reg", "aircraft registration", "ac reg", "a c reg", "aircraft id", "aircraftid", "aircraft ident", "immatriculation", "immat", "tail", "tail number", "tail no", "ident"],
  type: ["type", "aircraft type", "ac type", "a c type", "ac model", "aircraft model", "make model", "make model variant", "aircraft make model variant", "model", "type avion", "type appareil", "modele", "type aeronef", "aircraft"],
  function: ["function", "pilot role", "role on board", "role", "fonction", "capacity", "pilot function", "seat", "position", "crew function"],
  picName: ["pic name", "name pic", "name of pic", "captain", "captain name", "commandant", "cdb", "nom cdb", "nom du cdb", "nom commandant", "pic", "instructor name", "pilot1 name", "pilot 1 name"],
  // the other pilots, by name (mccPILOTLOG and CrewLounge number them: 1 is the pilot in command, 2 the co-pilot)
  sicName: ["sic name", "name sic", "name of sic", "sic", "co pilot", "copilot", "copilot name", "co pilot name", "name copilot", "name of copilot", "name co pilot", "second in command", "second in command name", "pilot2 name", "pilot 2 name", "pilot 2", "p2 name", "selected crew sic", "selected crew sic name", "first officer", "first officer name", "fo name", "copilote", "nom copilote", "nom du copilote", "nom opl", "opl", "name copiloto", "nombre copiloto", "copiloto"],
  crew3Name: ["pilot3 name", "pilot 3 name", "pilot 3", "selected crew relief", "relief name", "relief pilot", "relief pilot name", "observer name"],
  studentName: ["student name", "name student", "name of student", "student", "trainee name", "nom eleve", "nom de l eleve", "nom stagiaire", "selected crew student"],
  crew4Name: ["pilot4 name", "pilot 4 name", "pilot 4", "selected crew relief2", "relief2 name"],
  total: ["total", "duration total", "duration block", "total duration", "block duration", "time block", "block hours", "flight duration", "duration flight", "total block", "total time", "total flight time", "time total", "total time of flight", "block", "block time", "flight time", "temps total", "temps de vol", "temps bloc", "duree", "duration", "ttl", "totaltime"],
  night: ["night", "duration night", "night duration", "time night duration", "night time", "time night", "nuit", "temps nuit", "operational condition time night"],
  ifr: ["ifr", "duration ifr", "ifr time", "time ifr", "instrument", "actual instrument", "ifr temps", "operational condition time ifr", "temps ifr", "imc", "instrument flying"],
  // instrument time in cloud, when the file also has an IFR column (alone, it stands for the IFR time)
  actualImc: ["actual inst", "actual instrument", "actual imc", "imc", "imc time", "time imc", "actual instrument time", "duration actual instrument"],
  // line flying under supervision (line training)
  lifus: ["lifus", "lifus time", "time lifus", "line flying under supervision", "line training"],
  landingsDay: ["landings day", "ldgs day", "ldg day", "day ldgs", "landing day", "day landings", "ldg day", "day ldg", "atterrissages jour", "att jour", "day landings full stop", "landings", "ldg", "atterrissages"],
  landingsNight: ["landings night", "ldgs night", "ldg night", "night ldgs", "landing night", "night landings", "ldg night", "night ldg", "atterrissages nuit", "att nuit", "night landings full stop"],
  takeoffsDay: ["takeoffs day", "takeoff day", "tos day", "tkof day", "day takeoffs", "to day", "t o day", "decollages jour", "dec jour", "takeoffs"],
  takeoffsNight: ["takeoffs night", "takeoff night", "tos night", "tkof night", "night takeoffs", "to night", "t o night", "decollages nuit", "dec nuit"],
  pic: ["pic", "duration pic", "pic time", "time pic", "pilot function time pic", "temps cdb", "cdb temps", "commandant de bord", "p1", "cdb", "cdt", "heures cdb"],
  // PIC under supervision: its own column, never read as PIC (nor as a block time)
  picus: ["picus", "picus time", "time picus", "duration picus", "pic us", "pic u s", "p1 us", "p1 u s", "p1us", "p1s", "pic under supervision", "puis", "cdb sous supervision", "temps picus"],
  // single-pilot single / multi-engine time: recognised so they are not taken for block times; Geardown works them
  // out from the aircraft type
  singleEngine: ["se", "sp se", "single engine", "single pilot se", "single pilot single engine", "duration se", "time se", "mono se", "monomoteur", "sep time"],
  multiEngine: ["me", "sp me", "multi engine", "single pilot me", "single pilot multi engine", "duration me", "time me", "mono me", "multimoteur", "mep time"],
  copilot: ["co pilot", "duration sic", "duration copilot", "duration co pilot", "copilot", "sic", "sic time", "time sic", "copilote", "fo", "pilot function time co pilot", "p2", "temps opl", "opl"],
  dual: ["dual", "duration dual", "dual received", "time dual", "double commande", "pilot function time dual", "instruction recue"],
  instructor: ["instructor", "duration instructor", "dual given", "time instructor", "instructeur", "pilot function time instructor", "fi time", "cfi"],
  multiPilot: ["multi pilot", "duration multi pilot", "duration mp", "multi pilot time", "multipilote", "mp", "mcc", "multi crew", "time mp"],
  // cross-country time ("X-Country", LogTen's crossCountry, "Navigation" in French logbooks)
  xc: ["xc", "cross country", "x country", "crosscountry", "duration xc", "time xc", "xc time", "navigation", "temps navigation", "temps de navigation"],
  remarks: ["remarks", "remarques", "notes", "note", "comments", "comment", "pilot comments", "observations", "remarks and endorsements", "route"],
  // pilot flying / pilot monitoring on the sector: a flag (true / false, PF / PM)
  pilotFlying: ["pilot flying", "pf", "pf pm", "pilote aux commandes", "piloto a los mandos", "pf or pm"],
  fstdType: ["ac issim", "issim", "is sim", "fstd type", "simulator type", "sim type", "sim type", "simulator", "simulator type", "simulateur", "fstd", "fstd session type", "synthetic"],
  fstdTime: ["fstd time", "duration simulator", "duration sim", "duration fstd", "simulator duration", "time simulator", "sim time", "simulator time", "time sim", "simulated flight", "temps simulateur", "fstd total", "fstd session total time of session", "total time of session"],
};

const DURATION_FIELDS: ImportField[] = ["total", "night", "ifr", "pic", "picus", "copilot", "dual", "instructor", "multiPilot", "singleEngine", "multiEngine", "xc", "fstdTime", "actualImc", "lifus"];
const COUNT_FIELDS: ImportField[] = ["landingsDay", "landingsNight", "takeoffsDay", "takeoffsNight"];
const CLOCK_FIELDS: ImportField[] = ["out", "off", "on", "in"];
/** Words that rule a header out for a field ("LDGS_NIGHT" is not night time, "TIME_BLOCK_START" is not the total). */
const NOT: Partial<Record<ImportField, string[]>> = Object.fromEntries([
  ...DURATION_FIELDS.map((f) => [f, ["ldg", "ldgs", "landing", "landings", "takeoff", "takeoffs", "tos", "atterrissages", "decollages", "start", "end", "debut", "fin", "name", "nom", "type", "count", "nb", "number"]]),
  ...COUNT_FIELDS.map((f) => [f, ["duration", "time", "temps", "duree", "hours", "minutes"]]),
  // "Scheduled departure" is not the actual off-block; "Day SE in Command" is a function time, not "in"
  ...CLOCK_FIELDS.map((f) => [f, ["duration", "total", "duree", "ldgs", "ldg", "landings", "takeoffs", "airport", "place", "icao", "name", "scheduled", "sched", "command", "engine", "picus", "dual", "pilot"]]),
  ["dep", ["time", "duration", "heure"]],
  ["arr", ["time", "duration", "heure"]],
  ["registration", ["type", "model", "name"]],
  ["type", ["simulator", "fstd", "sim", "registration", "reg"]],
  ["picName", ["duration", "time"]],
  ...CREW_FIELDS.map((f) => [f, ["duration", "time", "temps", "hours", "id", "email", "phone", "takeoffs", "landings", "night", "day"]]),
  // a night or IFR column split by function or engine ("Night SE PICUS") is not the night time of the flight
  ["night", ["ldg", "ldgs", "landing", "landings", "takeoff", "takeoffs", "tos", "atterrissages", "decollages", "start", "end", "debut", "fin", "name", "nom", "type", "count", "nb", "number", "picus", "command", "dual", "p2", "copilot", "co", "engine", "se", "me"]],
  ["ifr", ["ldg", "ldgs", "landing", "landings", "takeoff", "takeoffs", "tos", "start", "end", "name", "nom", "type", "count", "nb", "number", "simulated", "approach", "approaches"]],
  ["function", ["supervision", "custom", "under"]],
  ["flightNumber", ["duration", "time", "date", "total"]],
]) as Partial<Record<ImportField, string[]>>;

/** lowercase, no accents, camelCase split ("TimeOut" -> "time out"), punctuation to spaces */
const norm = (s: string) =>
  s
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9#]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/* ---------- what a column's values look like ---------- */

type Kind = "date" | "icao" | "clock" | "duration" | "reg" | "regLoose" | "actype" | "func" | "int" | "text" | "hm" | "bool" | "pfpm" | "flag" | "typeName";

const DATE_RE = /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})([ t]\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?\s*(z|utc)?)?$/i;
/** 15-Mar-2024, 15 Mar 2024, 15 mars 2024, Mar 15, 2024, March 15 2024 */
const MONTHS: Record<string, number> = {
  jan: 1, january: 1, janv: 1, janvier: 1, januar: 1, ene: 1, enero: 1,
  feb: 2, february: 2, fev: 2, fevr: 2, fevrier: 2, februar: 2, febrero: 2,
  mar: 3, march: 3, mars: 3, marz: 3, maerz: 3, marzo: 3,
  apr: 4, april: 4, avr: 4, avril: 4, abr: 4, abril: 4,
  may: 5, mai: 5, mayo: 5,
  jun: 6, june: 6, juin: 6, juni: 6, junio: 6,
  jul: 7, july: 7, juil: 7, juillet: 7, juli: 7, julio: 7,
  aug: 8, august: 8, aout: 8, ago: 8, agosto: 8,
  sep: 9, sept: 9, september: 9, septembre: 9, septiembre: 9,
  oct: 10, october: 10, octobre: 10, okt: 10, oktober: 10, octubre: 10,
  nov: 11, november: 11, novembre: 11, noviembre: 11,
  dec: 12, december: 12, decembre: 12, dez: 12, dezember: 12, dic: 12, diciembre: 12,
};
const monthOf = (w: string) => MONTHS[w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\.$/, "")];
const NAMED_DATE_RE = /^(?:[a-z]{3,9}\.?,?\s+)?(\d{1,2})(?:st|nd|rd|th|er)?[\s\-/.]+([a-zA-Z\u00c0-\u00ff]{3,9}\.?)[\s\-/.,]+(\d{2,4})|^([a-zA-Z\u00c0-\u00ff]{3,9}\.?)[\s\-/.]+(\d{1,2})(?:st|nd|rd|th)?,?[\s\-/.]+(\d{2,4})/i;
const isNamedDate = (v: string) => {
  const m = v.match(NAMED_DATE_RE);
  return !!m && !!monthOf(m[2] ?? m[4] ?? "");
};
const ICAO_RE = /^[A-Z]{4}$|^[A-Z]{3}$/;
const CLOCK_RE = /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}[ T])?([01]?\d|2[0-3])[:h.]?[0-5]\d(:\d{2})?\s*(z|utc|gmt|lt|local)?$/i;
const DUR_RE = /^\d{1,4}[:h]\d{2}(:\d{2})?$|^\d{1,3}[.,]\d{1,2}$/;
const REG_RE = /^([A-Z]{1,2}|[A-Z]\d|\d[A-Z])-[A-Z0-9]{2,5}$|^N\d{1,5}[A-Z]{0,2}$|^HL\d{4}$|^JA[0-9A-Z]{4}$|^B-?\d{4,5}$/;
const TYPE_RE = /^[A-Z][A-Z0-9]{1,3}$/;
const FUNC_RE = /^(pic|sic|picus|p1|p2|p1s|p1us|fo|f\/o|cdb|opl|cpt|capt|captain|dual|fi|fe|tri|tre|cfi|instructor|student|copilot|co-pilot|copilote|eleve)$/i;

type Profile = Record<Kind, number> & { filled: number };

function profile(values: string[]): Profile {
  const p: Profile = { date: 0, icao: 0, clock: 0, duration: 0, reg: 0, regLoose: 0, actype: 0, func: 0, int: 0, text: 0, hm: 0, bool: 0, pfpm: 0, flag: 0, typeName: 0, filled: 0 };
  const vals = values.map((v) => v.trim()).filter(Boolean);
  if (!vals.length) return p;
  for (const v of vals) {
    const u = v.toUpperCase();
    if (DATE_RE.test(v) || isNamedDate(v) || /^\d{5}$/.test(v) && +v > 20000 && +v < 60000) p.date++;
    if (ICAO_RE.test(u) && u === v) p.icao++;
    if (CLOCK_RE.test(v)) p.clock++;
    if (DUR_RE.test(v) || /^\d{1,2}$/.test(v)) p.duration++;
    if (REG_RE.test(u)) p.reg++;
    if (/^[A-Z][A-Z0-9]{4,5}$/.test(u) && u === v) p.regLoose++;
    if (TYPE_RE.test(u) && /\d/.test(u)) p.actype++;
    // a type written out: "A220-300", "172S", "DA42 VI", "A318/A320" (letters and digits, not a time, a date or a registration)
    if (/[a-z]/i.test(v) && /\d/.test(v) && v.length <= 40 && !DATE_RE.test(v) && !isNamedDate(v) && !CLOCK_RE.test(v) && !DUR_RE.test(v) && !REG_RE.test(u)) p.typeName++;
    if (FUNC_RE.test(v)) p.func++;
    if (/^\d{1,2}$/.test(v)) p.int++;
    if (/^\d{1,4}[:h]\d{2}(:\d{2})?$|^\d{1,3}[.,]\d{1,2}$/.test(v)) p.hm++;
    if (/[a-z]{3,}/i.test(v) && v.length > 3) p.text++;
    if (/^(true|false|yes|no|oui|non)$/i.test(v)) p.bool++;
    if (/^(pf|pm|pnf)$/i.test(v)) p.pfpm++;
    if (/^[01x✓]$/i.test(v)) p.flag++;
  }
  for (const k of Object.keys(p) as (keyof Profile)[]) if (k !== "filled") p[k] /= vals.length;
  p.filled = vals.length / values.length;
  return p;
}

/** How well a column's values suit a field (1 = fits, 0 = impossible). Empty columns stay possible. */
function fit(field: ImportField, p: Profile): number {
  if (p.filled === 0) return 0.6;
  switch (field) {
    case "date": return p.date;
    case "dep": case "arr": return p.icao;
    case "out": case "off": case "on": case "in": return p.clock;
    // registrations without their hyphen (PHXYZ, FHZUN) as some apps store them
    case "registration": return Math.max(p.reg, p.regLoose * 0.6, p.actype * 0.3);
    // a column that holds registrations is never the type, whatever its title ("Aircraft")
    case "type": return p.reg > 0.7 ? 0 : Math.max(p.actype, p.text * 0.6);
    case "function": return p.func;
    case "total": case "night": case "ifr": case "pic": case "picus": case "copilot": case "dual": case "instructor": case "multiPilot":
    case "singleEngine": case "multiEngine": case "xc": case "fstdTime": case "actualImc": case "lifus":
      // a column of small whole numbers only (0, 1, 2…) is a count of landings, not a duration
      if (p.hm === 0 && p.int > 0.9) return 0.2;
      return Math.max(p.duration, p.clock * 0.9);
    case "landingsDay": case "landingsNight": case "takeoffsDay": case "takeoffsNight": return p.hm > 0.2 ? 0 : p.int;
    // a column of true / false (ForeFlight's "FlightReview") is a flag, not a name, a flight number or a remark
    case "picName": case "sicName": case "crew3Name": case "crew4Name": case "studentName": return p.text * (1 - p.bool);
    case "flightNumber": return /* AF1234, 1234, EZY12AB */ (1 - p.date - p.clock * 0.5) * (1 - p.bool);
    case "remarks": return (1 - p.date) * (1 - p.bool);
    case "fstdType": return 1 - p.date;
    case "pilotFlying": return Math.max(p.bool, p.pfpm, p.flag);
  }
}

/** Header score: whole-word synonym match, longer synonyms win ("departure time" beats "departure"). */
function headerScore(field: ImportField, header: string): number {
  const h = norm(header);
  if (!h) return 0;
  const words = new Set(h.split(" "));
  if (NOT[field]?.some((w) => words.has(w))) return 0;
  let best = 0;
  for (const syn of SYNONYMS[field]) {
    const sw = norm(syn);
    if (h === sw) best = Math.max(best, 100 + sw.length);
    const toks = sw.split(" ");
    if (toks.every((tk) => words.has(tk))) best = Math.max(best, 40 + 12 * toks.length - 3 * (words.size - toks.length));
  }
  return best;
}

/** a pilot flying flag: true / yes / PF → true, false / no / PM → false, anything else → not said */
function flagOf(v: string): boolean | undefined {
  if (/^(true|yes|oui|y|1|x|✓|pf)$/i.test(v.trim())) return true;
  if (/^(false|no|non|n|0|pm|pnf)$/i.test(v.trim())) return false;
  return undefined;
}

/** Maps each import field to a column index (or -1), from the header row and, when given, sample data rows. */
export function detectMapping(header: string[], sample: string[][] = []): Record<ImportField, number> {
  const result = Object.fromEntries(IMPORT_FIELDS.map((f) => [f, -1])) as Record<ImportField, number>;
  const profiles = header.map((_, i) => profile(sample.slice(0, 200).map((r) => r[i] ?? "")));
  const hasData = sample.length > 0;

  // 1) header names, weighted by how well the values fit
  const cands: { f: ImportField; i: number; s: number }[] = [];
  for (const f of IMPORT_FIELDS) {
    header.forEach((h, i) => {
      const hs = headerScore(f, h);
      if (!hs) return;
      const fi = hasData ? fit(f, profiles[i]!) : 1;
      // an exact column name ("AC_REG" holding "PHXYZ", "TIME_NIGHT" in minutes) is kept unless the values rule it out
      if (hasData && fi < (hs >= 100 ? 0.15 : 0.35)) return;
      cands.push({ f, i, s: hs * (0.5 + fi / 2) });
    });
  }
  cands.sort((a, b) => b.s - a.s);
  const used = new Set<number>();
  for (const c of cands) {
    if (result[c.f] !== -1 || used.has(c.i)) continue;
    result[c.f] = c.i;
    used.add(c.i);
  }
  if (!hasData) return result;

  // 2) the values alone, for what the headers did not give
  const free = (pred: (p: Profile) => boolean) => header.map((_, i) => i).filter((i) => !used.has(i) && profiles[i]!.filled > 0.3 && pred(profiles[i]!));
  const take = (f: ImportField, i: number | undefined) => {
    if (i === undefined || result[f] !== -1) return;
    result[f] = i;
    used.add(i);
  };
  take("date", free((p) => p.date > 0.8)[0]);
  // airports: the first ICAO-looking column is the departure, the next one the arrival
  const apts = free((p) => p.icao > 0.8);
  if (result.dep === -1 && result.arr === -1) {
    take("dep", apts[0]);
    take("arr", apts[1]);
  } else if (result.dep === -1) take("dep", apts.find((i) => i < result.arr) ?? apts[0]);
  else if (result.arr === -1) take("arr", apts.find((i) => i > result.dep) ?? apts[0]);
  take("registration", free((p) => p.reg > 0.7)[0]);
  take("type", free((p) => p.actype > 0.7 && p.reg < 0.3)[0]);
  // else a type written out ("A220-300", "172S"), under a title that says so: designators, when there are any, come first
  take("type", free((p) => Math.max(p.actype, p.typeName, p.text) > 0.7 && p.reg < 0.3).find((i) => /\b(type|typ|tipo|variant|variante|equipment|equip|model|modele|muster|modelo|icao type|aircraft|avion|aeronef|flugzeug|aeronave)\b/.test(norm(header[i]!)) && !/\b(sim|simulator|fstd|flight|vol|operation|name|class|category|remarks?)\b/.test(norm(header[i]!))));
  take("function", free((p) => p.func > 0.7)[0]);

  // clock times: block out / in (and takeoff / landing when there are four), in file order
  const clocks = free((p) => p.clock > 0.8 && p.date < 0.5);
  const missing = (["out", "off", "on", "in"] as const).filter((f) => result[f] === -1);
  if (missing.length === 4 && clocks.length >= 4) (["out", "off", "on", "in"] as const).forEach((f, k) => take(f, clocks[k]));
  else if (result.out === -1 && result.in === -1 && clocks.length >= 2) {
    // two clock columns followed by a duration equal to their difference: out, in, total
    take("out", clocks[0]);
    take("in", clocks[1]);
  }
  // total: a duration column, preferring the one that matches in - out
  if (result.total === -1) {
    const durs = free((p) => p.duration > 0.8 && p.int < 0.9);
    const diffOk = (i: number) => {
      if (result.out === -1 || result.in === -1) return 0;
      let ok = 0;
      let n = 0;
      for (const r of sample.slice(0, 100)) {
        const a = parseClock(clockPart(r[result.out] ?? ""));
        const b = parseClock(clockPart(r[result.in] ?? ""));
        const d = parseDuration(r[i] ?? "");
        if (!a || !b || d === null) continue;
        n++;
        const diff = (b.h * 60 + b.m - (a.h * 60 + a.m) + 1440) % 1440;
        if (Math.abs(diff - d) <= 5) ok++;
      }
      return n ? ok / n : 0;
    };
    const best = durs.map((i) => ({ i, s: diffOk(i) })).sort((a, b) => b.s - a.s)[0];
    take("total", best && (best.s > 0.5 || durs.length === 1) ? best.i : undefined);
  }
  return result;
}

/** "2024-05-26 08:30:00", "08:30:00Z", "0830" -> the HH:MM part */
const clockPart = (v: string) => {
  const m = v.trim().match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(?:z|utc|gmt|lt|local)?$/i);
  return m ? `${m[1]}:${m[2]}` : v.trim();
};

/** A doubt about a mapped column, found by cross-checking the values row by row. */
export interface MappingCheck {
  field: ImportField;
  /** i18n key: totalVsBlock, exceedsTotal, functionsVsTotal, notACount */
  issue: "totalVsBlock" | "exceedsTotal" | "functionsVsTotal" | "notACount" | "blockTooLong";
  /** share of the checked rows that disagree (0..1) */
  ratio: number;
  rows: number;
}

/**
 * Cross-checks the mapped columns against each other on the data itself (total = on-block − off-block,
 * night and IFR within the total, function times adding up to the total, landings as small counts).
 * Only reports a column when at least 20 % of the rows that can be checked disagree.
 */
export function checkMapping(rows: string[][], mapping: Record<ImportField, number>): MappingCheck[] {
  const sample = rows.slice(0, 300);
  const val = (r: string[], f: ImportField) => (mapping[f] >= 0 ? (r[mapping[f]] ?? "").trim() : "");
  // a column of whole numbers, one above 24: durations in minutes, as rowsToFlights reads them (CrewLounge, APDL)
  const minutes = new Set(DURATION_FIELDS.filter((f) => {
    const vals = rows.map((r) => val(r, f)).filter(Boolean);
    return vals.every((v) => /^\d+$/.test(v)) && vals.some((v) => Number(v) > 24);
  }));
  const dur = (v: string, f: ImportField) => (!v ? null : minutes.has(f) ? Number(v) : parseDuration(v));
  const out: MappingCheck[] = [];
  const add = (field: ImportField, issue: MappingCheck["issue"], bad: number, n: number) => {
    if (n >= 3 && bad / n >= 0.2) out.push({ field, issue, ratio: bad / n, rows: n });
  };
  if (mapping.total >= 0 && mapping.out >= 0 && mapping.in >= 0) {
    let n = 0;
    let bad = 0;
    for (const r of sample) {
      const a = parseClock(clockPart(val(r, "out")));
      const b = parseClock(clockPart(val(r, "in")));
      const t = dur(val(r, "total"), "total");
      if (!a || !b || t === null || t === 0) continue;
      n++;
      const diff = (b.h * 60 + b.m - (a.h * 60 + a.m) + 1440) % 1440;
      if (Math.abs(diff - t) > 5) bad++;
    }
    add("total", "totalVsBlock", bad, n);
  }
  // a duration read as a clock time ("0:45" taken as 00:45) gives blocks of 10 h or more
  if (mapping.out >= 0 && mapping.in >= 0) {
    let n = 0;
    let bad = 0;
    for (const r of sample) {
      const a = parseClock(clockPart(val(r, "out")));
      const b = parseClock(clockPart(val(r, "in")));
      if (!a || !b) continue;
      n++;
      if ((b.h * 60 + b.m - (a.h * 60 + a.m) + 1440) % 1440 > 16 * 60) bad++;
      else if (mapping.total >= 0 && dur(val(r, "total"), "total") === b.h * 60 + b.m && b.h * 60 + b.m < a.h * 60 + a.m) bad++;
    }
    add("in", "blockTooLong", bad, n);
  }
  for (const f of ["night", "ifr", "pic", "picus", "copilot", "dual", "instructor", "multiPilot"] as const) {
    if (mapping[f] < 0 || mapping.total < 0) continue;
    let n = 0;
    let bad = 0;
    for (const r of sample) {
      const t = dur(val(r, "total"), "total");
      const v = dur(val(r, f), f);
      if (t === null || v === null || t === 0) continue;
      n++;
      if (v > t + 1) bad++;
    }
    add(f, "exceedsTotal", bad, n);
  }
  const fn = (["pic", "copilot", "dual", "instructor"] as const).filter((f) => mapping[f] >= 0);
  if (fn.length >= 2 && mapping.total >= 0) {
    let n = 0;
    let bad = 0;
    for (const r of sample) {
      const t = dur(val(r, "total"), "total");
      if (t === null || t === 0) continue;
      const sum = fn.reduce((s, f) => s + (dur(val(r, f), f) ?? 0), 0);
      if (sum === 0) continue;
      n++;
      if (Math.abs(sum - t) > 2 && sum < t) bad++;
    }
    if (n >= 3 && bad / n >= 0.2) out.push({ field: "total", issue: "functionsVsTotal", ratio: bad / n, rows: n });
  }
  for (const f of ["landingsDay", "landingsNight", "takeoffsDay", "takeoffsNight"] as const) {
    if (mapping[f] < 0) continue;
    let n = 0;
    let bad = 0;
    for (const r of sample) {
      const v = val(r, f);
      if (!v) continue;
      n++;
      if (!/^\d{1,2}$/.test(v) || Number(v) > 20) bad++;
    }
    add(f, "notACount", bad, n);
  }
  return out;
}

export interface TableAnalysis {
  /** index of the header row in the file (title lines above it are skipped) */
  headerRow: number;
  /** column names (a two-row header is merged: "Departure Place") */
  header: string[];
  /** data rows, after the header */
  rows: string[][];
  mapping: Record<ImportField, number>;
  dateOrder: DateOrder;
  /** doubts found by cross-checking the values */
  checks: MappingCheck[];
  /** columns with data that no field uses */
  unused: string[];
  /** the logbook app the file was exported from, when recognised (ForeFlight, LogTen…) */
  app?: LogbookApp;
}

/**
 * Finds the header (it may sit under a title, or span two rows as in the EASA paper logbook), maps every
 * column from its name and its values, and guesses the date order (31/12 vs 12/31).
 */
export function analyseTable(table: string[][]): TableAnalysis {
  // exports of other logbook apps have their own layout: flatten it first (ForeFlight sections, LogTen prefixes…)
  const prepared = prepareLogbookTable(table);
  if (prepared.app || prepared.header.includes("From") && prepared.header.at(-1) === "To") {
    const data = prepared.rows;
    const mapping = detectMapping(prepared.header, data);
    const used = new Set(Object.values(mapping));
    return {
      headerRow: 0,
      header: prepared.header,
      rows: data,
      mapping,
      dateOrder: guessDateOrder(data.map((r) => (mapping.date >= 0 ? r[mapping.date] ?? "" : ""))),
      checks: checkMapping(data, mapping),
      unused: prepared.header.filter((h, i) => h && !used.has(i) && data.some((r) => (r[i] ?? "").trim())),
      app: prepared.app,
    };
  }
  const rows = table.filter((r) => r.some((c) => (c ?? "").trim()));
  const hits = (r: string[]) => r.reduce((n, c) => n + (IMPORT_FIELDS.some((f) => headerScore(f, c) > 0) && !DATE_RE.test(c.trim()) ? 1 : 0), 0);
  let headerRow = 0;
  let best = -1;
  for (let i = 0; i < Math.min(15, rows.length); i++) {
    const h = hits(rows[i]!);
    if (h > best) {
      best = h;
      headerRow = i;
    }
  }
  // a two-row header whose second row (Place / Time, Day / Night…) names more fields than the first: start one row up
  const above = rows[headerRow - 1];
  if (above && hits(above) >= 2 && !above.some((c) => DATE_RE.test((c ?? "").trim())) && profile(rows[headerRow]!).clock < 0.2 && rows[headerRow]!.filter((c) => (c ?? "").trim()).length > above.filter((c) => (c ?? "").trim()).length) headerRow--;
  let header = (rows[headerRow] ?? []).map((c) => (c ?? "").trim());
  let dataStart = headerRow + 1;
  // two-row header: the next row holds sub-headers (Place / Time, Day / Night, SE / ME…) and no data
  const next = rows[dataStart];
  if (next && hits(next) >= 2 && !next.some((c) => DATE_RE.test((c ?? "").trim())) && profile(next).clock < 0.2) {
    let parent = "";
    header = header.map((h, i) => {
      if (h) parent = h;
      const sub = (next[i] ?? "").trim();
      return sub ? `${h || parent} ${sub}`.trim() : h;
    });
    dataStart++;
  }
  const data = rows.slice(dataStart);
  const mapping = detectMapping(header, data);
  const used = new Set(Object.values(mapping));
  const unused = header.filter((h, i) => h && !used.has(i) && data.some((r) => (r[i] ?? "").trim()));
  return {
    headerRow,
    header,
    rows: data,
    mapping,
    dateOrder: guessDateOrder(data.map((r) => (mapping.date >= 0 ? r[mapping.date] ?? "" : ""))),
    checks: checkMapping(data, mapping),
    unused,
  };
}

/** 31/12/2024 -> dmy, 12/31/2024 -> mdy, 2024-12-31 -> ymd (default dmy, the European order). */
export function guessDateOrder(values: string[]): DateOrder {
  let dmy = 0;
  let mdy = 0;
  let ymd = 0;
  for (const v of values) {
    const s = v.trim();
    if (/^\d{4}[-/.]/.test(s)) ymd++;
    const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/);
    if (m) {
      if (+m[1]! > 12) dmy++;
      if (+m[2]! > 12) mdy++;
    }
  }
  if (ymd > dmy && ymd > mdy) return "ymd";
  return mdy > dmy ? "mdy" : "dmy";
}

export type DateOrder = "dmy" | "mdy" | "ymd";

export function parseFlexibleDate(input: string, order: DateOrder = "dmy"): string | null {
  const s = input.trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1]!, +m[2]!, +m[3]!);
  // 15/03/2024, 15.03.24, and with a time after it as spreadsheets export dates ("15/03/2024 00:00")
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:[ t]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:z|utc)?)?$/i);
  if (m) {
    const y = fullYear(+m[3]!);
    const [a, b] = [+m[1]!, +m[2]!];
    // a file whose dates are year first, the year on two digits ("19-01-04" = 4 January 2019)
    if (order === "ymd" && m[1]!.length === 2) return iso(fullYear(a), b, +m[3]!);
    return order === "mdy" ? iso(y, a, b) : iso(y, b, a);
  }
  // 15-Mar-2024, 15 mars 2024, Mar 15, 2024
  m = s.match(NAMED_DATE_RE);
  if (m) {
    const mo = monthOf(m[2] ?? m[4] ?? "");
    if (mo) return iso(fullYear(+(m[3] ?? m[6])!), mo, +(m[1] ?? m[5])!);
  }
  // Excel serial date
  if (/^\d{5}$/.test(s)) {
    const t = Date.UTC(1899, 11, 30) + Number(s) * 86_400_000;
    return new Date(t).toISOString().slice(0, 10);
  }
  return null;
}

const fullYear = (y: number) => (y < 100 ? y + (y > 70 ? 1900 : 2000) : y);

function iso(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  // a day the month does not have (31/02) is not a date
  if (new Date(Date.UTC(y, mo - 1, d)).getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseFunction(v: string): PilotFunction | null {
  const s = norm(v);
  if (!s) return null;
  if (/picus|puis/.test(s)) return "PICUS";
  if (/^(pic|cdb|captain|cpt|commandant|p1)/.test(s)) return "PIC";
  if (/^(sic|fo|f\/o|copi|co pi|opl|p2|first officer)/.test(s)) return "SIC";
  if (/(dual|eleve|student|double)/.test(s)) return "DUAL";
  if (/^(fe|examin)/.test(s)) return "FE";
  if (/^(fi|cfi|instruc|tri|cri|iri)/.test(s)) return "FI";
  return null;
}

export interface ImportedRow {
  rowIndex: number;
  input?: FlightFormInput;
  /** When the file provides totals, they win over computed values. */
  explicit: ExplicitTimes;
  errors: string[];
  /** read but worth a look: "airport" (a code that is not a known airport, kept as written) */
  warnings?: string[];
}

export function rowsToFlights(
  rows: string[][],
  mapping: Record<ImportField, number>,
  opts: {
    dateOrder?: DateOrder;
    defaultFunction?: PilotFunction;
    pilotFlying?: boolean;
    /** IANA time zone of an airport: times written as local ("09:00 LOCAL", "09:00 LT") are converted to UTC */
    timezoneOf?: (code: string) => string | undefined;
    /** the name of the pilot whose logbook it is */
    self?: string;
  } = {},
): ImportedRow[] {
  const get = (r: string[], f: ImportField) => (mapping[f] >= 0 ? (r[mapping[f]] ?? "").trim() : "");
  const num = (v: string) => (v === "" ? undefined : Number.isFinite(Number(v)) ? Number(v) : undefined);
  // durations in whole minutes (CrewLounge, APDL): a column of whole numbers, one above 24, cannot be hours
  const inMinutes = new Set(
    DURATION_FIELDS.filter((f) => {
      if (mapping[f] < 0) return false;
      const vals = rows.map((r) => (r[mapping[f]] ?? "").trim()).filter(Boolean);
      return vals.length > 0 && vals.every((v) => /^\d+$/.test(v)) && vals.some((v) => Number(v) > 24);
    }),
  );
  const durOf = (r: string[], f: ImportField) => {
    const v = get(r, f);
    if (v === "") return undefined;
    return inMinutes.has(f) && /^\d+$/.test(v) ? Number(v) : parseDuration(v) ?? undefined;
  };
  const dur = (v: string) => (v === "" ? undefined : parseDuration(v) ?? undefined);
  const clock = (v: string) => {
    if (!v) return undefined;
    const c = parseClock(clockPart(v));
    return c ? `${String(c.h).padStart(2, "0")}:${String(c.m).padStart(2, "0")}` : undefined;
  };

  // Does the document record takeoffs? Once it does, a blank is a real zero (the pilot landed, the other one took
  // off). When it never does (no column, blanks, or zeros beside several landings) they are left undefined, and the
  // flight takes one per landing.
  const tos = rows.flatMap((r) => [get(r, "takeoffsDay"), get(r, "takeoffsNight")]).filter((v) => v !== "");
  const landed = rows.filter((r) => num(get(r, "landingsDay")) || num(get(r, "landingsNight"))).length;
  const takeoffsKept = tos.some((v) => !!num(v)) || (tos.length > 0 && landed < 5);
  const takeoffsOf = (r: string[], f: ImportField) => (takeoffsKept ? num(get(r, f)) ?? 0 : undefined);

  // Who was flying, when the file has a column for it. LogTen and others only mark the flights as pilot flying: a
  // blank is then "not flying"; in a column that writes both answers, a blank says nothing.
  const pfFlags = mapping.pilotFlying >= 0 ? rows.map((r) => flagOf(get(r, "pilotFlying"))) : [];
  const pfMarksOnly = pfFlags.includes(true) && !pfFlags.includes(false);
  // The landings marked come first: a file that records them says so who landed, flight by flight (PF = landed). The
  // column is only read when the file records no landing at all.
  const pfOf = (r: string[]) =>
    landed > 0
      ? !!(num(get(r, "landingsDay")) || num(get(r, "landingsNight")))
      : flagOf(get(r, "pilotFlying")) ?? (pfMarksOnly && get(r, "pilotFlying") === "" ? false : undefined);

  // a name, not a time or a number left in a column chosen by mistake, nor the pilot's own place ("SELF")
  const nameOf = (r: string[], f: ImportField) => {
    const v = get(r, f).replace(/\s+/g, " ");
    return /\p{L}{2}/u.test(v) && !/^(self|true|false|yes|no|oui|non|n\/?a|none|null)$/i.test(v) ? v : "";
  };

  // the pilot, as this file writes them: the name in command on most flights logged as pilot in command
  const commanders = new Map<string, number>();
  let commanded = 0;
  for (const r of rows) {
    const k = durOf(r, "pic") ? personKey(nameOf(r, "picName")) : "";
    if (k) (commanded++, commanders.set(k, (commanders.get(k) ?? 0) + 1));
  }
  const top = [...commanders].sort((a, b) => b[1] - a[1])[0];
  const selfKeys = new Set([personKey(opts.self ?? ""), top && commanded >= 5 && top[1] > commanded / 2 ? top[0] : ""].filter(Boolean));
  const isSelf = (name: string) => selfKeys.has(personKey(name));

  return rows.map((r, rowIndex) => {
    const errors: string[] = [];
    const date = parseFlexibleDate(get(r, "date"), opts.dateOrder);
    if (!date) errors.push("date");
    let utcDate: string | null = null;
    // A "simulator" / "FSTD" column often holds the session time (the EASA logbook's FSTD "total time of
    // session"), not the device type: a value that reads as a duration is taken as the session time.
    // a simulator flag ("sim", TRUE) marks a session; FALSE / no / 0 / 0:00 do not
    const flag = get(r, "fstdType");
    const rawFstd = /^(false|no|non|n|0|0:00|00:00|0[.,]0+)$/i.test(flag) ? "" : flag;
    const fstdTypeIsTime = /^\d{1,2}\s*[:hH]\s*\d{2}$|^\d+([.,]\d+)?$/.test(rawFstd.trim());
    const fstdTime = durOf(r, "fstdTime") ?? (fstdTypeIsTime ? dur(rawFstd.trim()) : undefined);
    const fstdType = fstdTypeIsTime || /^(true|yes|oui|y|sim|fstd|ffs)$/i.test(rawFstd) ? undefined : rawFstd || undefined;
    // a training device written as an aircraft, without any simulator flag: "SIMAL2501" registration, ALSIM /
    // FNPT / FFS type (the session would otherwise count as flight time)
    const simDevice = isFstdNumber(get(r, "registration")) || /^(sim|fnpt|ffs|ftd|fstd)/i.test(get(r, "registration")) || /\b(alsim|fnpt|ffs|ftd|fstd|simulat\w*)\b/i.test(get(r, "type"));
    const isFstd = !!rawFstd || (!!fstdTime && !get(r, "registration")) || simDevice;
    const dep = get(r, "dep").toUpperCase();
    const arr = get(r, "arr").toUpperCase();
    // (unlike a PDF logbook line, a file's line without airports is often a carried total, "previous experience":
    // left out here)
    if (!isFstd && (!dep || !arr)) errors.push("route");

    const explicit: ImportedRow["explicit"] = {
      total: durOf(r, "total"),
      night: durOf(r, "night"),
      ifr: durOf(r, "ifr"),
      pic: durOf(r, "pic"),
      picus: durOf(r, "picus"),
      copilot: durOf(r, "copilot"),
      dual: durOf(r, "dual"),
      instructor: durOf(r, "instructor"),
      multiPilot: durOf(r, "multiPilot"),
      singleEngine: durOf(r, "singleEngine"),
      multiEngine: durOf(r, "multiEngine"),
      xc: durOf(r, "xc"),
    };
    if (pfOf(r) !== undefined) explicit.pilotFlying = pfOf(r);
    let fn = parseFunction(get(r, "function"));
    if (!fn) {
      if (explicit.pic) fn = "PIC";
      else if (explicit.picus) fn = "PICUS";
      else if (explicit.copilot) fn = "SIC";
      else if (explicit.dual) fn = "DUAL";
      else if (explicit.instructor) fn = "FI";
      // no function time at all (a LogTen export without its SIC column): the pilot is named as co-pilot, under
      // someone else's command
      else if (isSelf(nameOf(r, "sicName")) && nameOf(r, "picName") && !isSelf(nameOf(r, "picName"))) {
        fn = "SIC";
        if (!isFstd) explicit.copilot = explicit.total;
      }
    }
    // local times: converted to UTC with the airport's zone (departure for out / off, arrival for on / in)
    const isLocal = (f: ImportField) => /\b(local|lt)$/i.test(get(r, f));
    const utcOf = (f: ImportField, airport: string, day: string | null): string | undefined => {
      const c = clock(get(r, f));
      if (!c || !day || !isLocal(f)) return c;
      const tz = opts.timezoneOf?.(airport);
      if (!tz) return c;
      const [y, mo, d] = day.split("-").map(Number) as [number, number, number];
      const asUtc = Date.UTC(y, mo - 1, d, Number(c.slice(0, 2)), Number(c.slice(3)));
      return new Date(asUtc - tzOffsetMs(tz, asUtc)).toISOString().slice(11, 16);
    };
    const out = utcOf("out", dep, date);
    const inn = utcOf("in", arr, date);
    if (date && isLocal("out") && opts.timezoneOf?.(dep) && clock(get(r, "out"))) {
      // the UTC day of a local off-block before dawn east of Greenwich (or late evening west) is the day before / after
      const [y, mo, d] = date.split("-").map(Number) as [number, number, number];
      const c = clock(get(r, "out"))!;
      const asUtc = Date.UTC(y, mo - 1, d, Number(c.slice(0, 2)), Number(c.slice(3)));
      const utcDay = new Date(asUtc - tzOffsetMs(opts.timezoneOf(dep)!, asUtc)).toISOString().slice(0, 10);
      if (utcDay !== date) utcDate = utcDay;
    }
    if (!isFstd && !out && !inn && !explicit.total) errors.push("times");

    // the co-pilot of a flight logged as co-pilot, PICUS or under instruction is the pilot of this logbook
    const func = fn ?? opts.defaultFunction ?? "PIC";
    const crew: { name: string; role: string }[] = [];
    const picKey = personKey(get(r, "picName"));
    for (const f of CREW_FIELDS) {
      const name = (f === "sicName" || f === "studentName") && !inCommand(func) ? "" : nameOf(r, f);
      if (!name || isSelf(name) || personKey(name) === picKey || crew.some((m) => personKey(m.name) === personKey(name))) continue;
      crew.push({ name, role: f === "sicName" ? "SIC" : f === "studentName" ? "STUDENT" : "CREW" });
    }

    const input: FlightFormInput | undefined = date
      ? {
          date: utcDate ?? date,
          flightNumber: get(r, "flightNumber") || undefined,
          depIcao: dep || (isFstd ? "FSTD" : ""),
          arrIcao: arr || (isFstd ? "FSTD" : ""),
          out,
          off: utcOf("off", dep, date),
          on: utcOf("on", arr, date),
          in: inn,
          registration: normalizeRegistration(get(r, "registration")),
          aircraftTypeIcao: get(r, "type").toUpperCase() || undefined,
          function: func,
          picName: get(r, "picName") || undefined,
          ...(crew.length ? { crew } : {}),
          ifr: (explicit.ifr ?? 0) > 0,
          nightOverrideMin: explicit.night,
          xcMin: explicit.xc,
          ...(mapping.actualImc >= 0 && mapping.ifr >= 0 ? { actualImcMin: durOf(r, "actualImc") } : {}),
          ...(mapping.lifus >= 0 ? { lifusMin: durOf(r, "lifus") } : {}),
          ifrOverrideMin: explicit.ifr,
          takeoffsDay: takeoffsOf(r, "takeoffsDay"),
          takeoffsNight: takeoffsOf(r, "takeoffsNight"),
          landingsDay: num(get(r, "landingsDay")),
          landingsNight: num(get(r, "landingsNight")),
          autoLandings: false,
          pilotFlying: explicit.pilotFlying ?? opts.pilotFlying ?? false,
          isFstd,
          fstdType: fstdType ?? (simDevice ? get(r, "type") || get(r, "registration") || undefined : undefined),
          // a session flagged as simulator with only a total (mccPILOTLOG "sim"): the total is the session time
          fstdMin: fstdTime ?? (isFstd ? explicit.total : undefined),
          remarks: get(r, "remarks") || undefined,
        }
      : undefined;
    return { rowIndex, input, explicit, errors };
  });
}

/**
 * Set for every flight of an import by the pilot ("doc": keep what was read, row by row): flight rules, function,
 * and cross-country ("other": the whole flight when it lands elsewhere than it took off).
 */
export interface ImportChoices {
  rules: "doc" | "VFR" | "IFR";
  function: "doc" | "PIC" | "SIC" | "PICUS" | "DUAL";
  xc?: "doc" | "other" | "none";
}

/** Minutes between two HH:MM clock times (past midnight allowed), or undefined. */
export function clockSpan(out?: string, inn?: string): number | undefined {
  const a = parseClock(out ?? "");
  const b = parseClock(inn ?? "");
  if (!a || !b) return undefined;
  return (b.h * 60 + b.m - (a.h * 60 + a.m) + 1440) % 1440;
}

/** The flight time of a row as it will be logged: the written total, else its block times. */
/** The times a logbook file writes for a flight, kept over the ones worked out from its clocks and aircraft. */
export interface ExplicitTimes {
  total?: number;
  night?: number;
  ifr?: number;
  pic?: number;
  picus?: number;
  copilot?: number;
  dual?: number;
  instructor?: number;
  multiPilot?: number;
  singleEngine?: number;
  multiEngine?: number;
  xc?: number;
  /** the file has a column for who was flying, and answers for this flight */
  pilotFlying?: boolean;
}

/**
 * Multi-pilot, single-pilot single-engine or single-pilot multi-engine as the file says, when it has those columns
 * (an aircraft type the app does not know would otherwise count as single-pilot single-engine). A simulator session
 * has none.
 */
export function applyExplicitOperation(
  d: { totalMin: number; multiPilotMin: number; singlePilotSeMin: number; singlePilotMeMin: number },
  ex: Pick<ExplicitTimes, "multiPilot" | "singleEngine" | "multiEngine">,
  isFstd?: boolean,
) {
  if (isFstd || (ex.multiPilot === undefined && ex.singleEngine === undefined && ex.multiEngine === undefined)) return;
  const total = d.totalMin;
  const se = ex.singleEngine ?? 0;
  const me = ex.multiEngine ?? 0;
  if ((ex.multiPilot ?? 0) > 0) {
    Object.assign(d, { multiPilotMin: total, singlePilotSeMin: 0, singlePilotMeMin: 0 });
    return;
  }
  // a multi-pilot column left at 0:00 with nothing in the single-pilot columns says nothing (many exports write 0
  // in every empty cell): the split worked out from the aircraft stays
  if (!se && !me) return;
  const multiEngine = me >= se && me > 0;
  Object.assign(d, { multiPilotMin: 0, singlePilotSeMin: multiEngine ? 0 : total, singlePilotMeMin: multiEngine ? total : 0 });
}

export const rowMinutes = (r: ImportedRow) => r.explicit.total ?? clockSpan(r.input?.out, r.input?.in);

/**
 * Applies the pilot's choice to every row of an import (a student's page: VFR, dual). The function chosen
 * replaces the function-time columns read (they would contradict it); VFR clears the IFR time, IFR makes the
 * whole flight IFR unless the document gave its IFR time.
 */
export function applyImportChoices(rows: ImportedRow[], c: ImportChoices): ImportedRow[] {
  const xc = c.xc ?? "doc";
  if (c.rules === "doc" && c.function === "doc" && xc === "doc") return rows;
  return rows.map((r) => {
    if (!r.input) return r;
    const input = { ...r.input };
    const explicit = { ...r.explicit };
    if (c.rules === "VFR") {
      input.ifr = false;
      input.ifrOverrideMin = 0;
      explicit.ifr = 0;
    } else if (c.rules === "IFR") {
      input.ifr = true;
      if (!explicit.ifr) {
        input.ifrOverrideMin = undefined;
        explicit.ifr = undefined;
      }
    }
    if (c.function !== "doc") {
      input.function = c.function;
      explicit.pic = explicit.picus = explicit.copilot = explicit.dual = explicit.instructor = undefined;
    }
    if (xc !== "doc" && !input.isFstd) {
      const away = !!input.depIcao && !!input.arrIcao && input.depIcao !== input.arrIcao;
      const min = xc === "other" && away ? rowMinutes({ ...r, input, explicit }) ?? 0 : 0;
      input.xcMin = min;
      explicit.xc = min;
    }
    return { ...r, input, explicit };
  });
}

/** A correction typed by the pilot on one row before importing (every field optional). */
export interface ImportRowEdit {
  date?: string;
  dep?: string;
  arr?: string;
  out?: string;
  in?: string;
  /** minutes */
  total?: number;
  night?: number;
  xc?: number;
  registration?: string;
  type?: string;
  landings?: number;
  rules?: "VFR" | "IFR";
  function?: "PIC" | "SIC" | "PICUS" | "DUAL";
  fstdType?: string;
  fstdMin?: number;
  excluded?: boolean;
  /** imported although it looks like a flight already in the logbook */
  keepDuplicate?: boolean;
}

/** A row with the pilot's correction applied, its errors worked out again. */
export function editImportedRow(r: ImportedRow, e: ImportRowEdit | undefined): ImportedRow & { excluded?: boolean; keepDuplicate?: boolean } {
  if (!e) return r;
  if (!r.input) return { ...r, ...(e.excluded ? { excluded: true } : {}), ...(e.keepDuplicate ? { keepDuplicate: true } : {}) };
  const input = { ...r.input };
  const explicit = { ...r.explicit };
  if (e.date !== undefined) input.date = e.date;
  if (e.dep !== undefined) input.depIcao = e.dep.trim().toUpperCase();
  if (e.arr !== undefined) input.arrIcao = e.arr.trim().toUpperCase();
  if (e.out !== undefined) input.out = e.out || undefined;
  if (e.in !== undefined) input.in = e.in || undefined;
  if (e.total !== undefined) explicit.total = e.total;
  if (e.night !== undefined) {
    explicit.night = e.night;
    input.nightOverrideMin = e.night;
  }
  if (e.xc !== undefined) {
    explicit.xc = e.xc;
    input.xcMin = e.xc;
  }
  if (e.registration !== undefined) input.registration = e.registration.trim().toUpperCase() || undefined;
  if (e.type !== undefined) input.aircraftTypeIcao = e.type.trim().toUpperCase() || undefined;
  if (e.landings !== undefined) {
    input.landingsDay = e.landings;
    input.landingsNight = 0;
    input.takeoffsDay = e.landings;
    input.takeoffsNight = 0;
  }
  if (e.rules === "VFR") {
    input.ifr = false;
    input.ifrOverrideMin = 0;
    explicit.ifr = 0;
  } else if (e.rules === "IFR") {
    input.ifr = true;
    input.ifrOverrideMin = undefined;
    explicit.ifr = undefined;
  }
  if (e.function) {
    input.function = e.function;
    explicit.pic = explicit.picus = explicit.copilot = explicit.dual = explicit.instructor = undefined;
  }
  if (e.fstdType !== undefined) input.fstdType = e.fstdType || undefined;
  if (e.fstdMin !== undefined) input.fstdMin = e.fstdMin;
  const errors: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) errors.push("date");
  if (!input.isFstd && (!input.depIcao || !input.arrIcao)) errors.push("route");
  if (!input.isFstd && !input.out && !input.in && !explicit.total) errors.push("times");
  // an airport typed again is no longer the unknown code that was read
  const warnings = e.dep !== undefined || e.arr !== undefined ? r.warnings?.filter((w) => w !== "airport") : r.warnings;
  return { ...r, input, explicit, errors, warnings, ...(e.excluded ? { excluded: true } : {}), ...(e.keepDuplicate ? { keepDuplicate: true } : {}) };
}

/**
 * The date of a flight stored in another shape than YYYY-MM-DD ("19-01-04"), which the server refuses: taken from
 * its block or flight times when they are known (the UTC day of the first one), else read as a written date.
 * undefined when the date is already well formed or cannot be worked out.
 */
export function repairFlightDate(f: { date: string; outUtc?: string | null; offUtc?: string | null; onUtc?: string | null; inUtc?: string | null }): string | undefined {
  const ok = (d: string | null | undefined) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  if (ok(f.date)) return undefined;
  for (const t of [f.outUtc, f.offUtc, f.onUtc, f.inUtc]) {
    const d = t && !Number.isNaN(Date.parse(t)) ? new Date(t).toISOString().slice(0, 10) : undefined;
    if (ok(d)) return d;
  }
  // "19-01-04": two-digit groups with dashes are the short form of YYYY-MM-DD, year first
  const short = (f.date ?? "").trim().match(/^(\d{2})-(\d{2})-(\d{2})$/);
  const d = short ? parseFlexibleDate(short[0], "ymd") : parseFlexibleDate(f.date ?? "");
  return ok(d) ? d! : undefined;
}
