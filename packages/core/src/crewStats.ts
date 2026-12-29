import { pfOrPm } from "./logbookMonths";
import type { CrewMember, Flight, PilotFunction } from "./types";

/**
 * Who the pilot flew with: the people named on a flight (captain, first officer, others), the same person across the
 * logbook, what was flown together, and two names of one person brought together ("Dufour" and "Maxime Dufour").
 *
 * A signed flight keeps the captain's name it was signed with (it is part of what the signature covers): the merged
 * name is then written in the crew list, under the role "PIC", which the signature does not cover.
 */

/** "student": the trainee of an instructor, never counted as a first officer. */
export type Seat = "pic" | "sic" | "student" | "other";
export interface CrewPerson {
  name: string;
  role: string;
  seat: Seat;
}

const SELF_WORDS = new Set(["self", "moi", "selbst", "yo", "me", "myself"]);
const PIC_ROLE = /^(pic|cpt|capt\.?|captain|cdb|cdt|cmd|commander|commandant|kapit(ä|ae)n)$/i;
const SIC_ROLE = /^(sic|fo|f\/o|opl|co-?pi|co-?pilote?|first officer|second in command|copiloto)$/i;
const STUDENT_ROLE = /^(student|student pilot|trainee|stagiaire|élève|eleve|schüler|flugschüler|alumno|alumna)$/i;
const TITLE = /^(capt|captain|cpt|cdt|cdb|cmdt|mr|mrs|mme|fo|opl)$/;

/** The pilot is in command (or instructing, examining): the others are then the first officer and the student. */
export const inCommand = (fn: PilotFunction): boolean => fn === "PIC" || fn === "FI" || fn === "FE";

/** The words of a name, without accents, case, punctuation or a leading title ("Cdt DUFOUR, Maxime": dufour, maxime). */
const words = (name: string): string[] => {
  const w = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return w.length > 1 && TITLE.test(w[0]!) ? w.slice(1) : w;
};
/** One key for a name however it is written: "DUFOUR Maxime" and "Maxime Dufour" are the same person. */
export const personKey = (name: string): string => words(name).sort().join(" ");

const clean = (name: string | undefined) => (name ?? "").trim().replace(/\s+/g, " ");
const isSelf = (name: string, self?: string) => SELF_WORDS.has(name.toLowerCase()) || (!!self && !!personKey(self) && personKey(name) === personKey(self));

/** Everyone else on the flight: the captain first, then the first officer, the student, the others. The pilot is left out. */
export function crewOf(f: Pick<Flight, "function" | "picName" | "crew">, self?: string): CrewPerson[] {
  const crew = (f.crew ?? []).filter((m) => clean(m?.name));
  const cmd = inCommand(f.function);
  // the merged name of a signed flight, else the name in the PIC column, else the captain of the roster
  const written = f.function === "PIC" ? "" : clean(f.picName);
  const merged = crew.find((m) => m.role === "PIC");
  const pic = clean(merged?.name) || written || (cmd ? "" : clean(crew.find((m) => PIC_ROLE.test(m.role))?.name));
  const out: CrewPerson[] = [];
  const seen = new Set<string>();
  const add = (p: CrewPerson) => {
    const k = personKey(p.name);
    if (!k || seen.has(k) || isSelf(p.name, self)) return;
    seen.add(k);
    out.push(p);
  };
  if (pic && f.function !== "PIC") add({ name: pic, role: "PIC", seat: "pic" });
  const rest = crew.filter((m) => !(f.function !== "PIC" && pic && PIC_ROLE.test(m.role)));
  for (const m of rest) if (SIC_ROLE.test(m.role)) add({ name: clean(m.name), role: m.role, seat: "sic" });
  for (const m of rest) if (STUDENT_ROLE.test(m.role)) add({ name: clean(m.name), role: m.role, seat: "student" });
  for (const m of rest) if (!SIC_ROLE.test(m.role) && !STUDENT_ROLE.test(m.role)) add({ name: clean(m.name), role: m.role, seat: PIC_ROLE.test(m.role) ? "pic" : "other" });
  return out;
}

export interface CockpitPilot {
  /** null: the pilot whose logbook it is, when their name is not known */
  name: string | null;
  self: boolean;
  /** pilot flying (nobody on a simulator session) */
  pf: boolean;
  /** the trainee of the flight, not a first officer */
  student?: boolean;
}

/** The two pilots of a flight, the one in command first; null when the other one is not named. `more`: the rest of the crew. */
export function cockpit(f: Flight, self?: string): { pilots: [CockpitPilot, CockpitPilot]; more: CrewPerson[] } | null {
  const crew = crewOf(f, self);
  const cmd = inCommand(f.function);
  const seat = (...order: Seat[]) => order.map((s) => crew.find((p) => p.seat === s)).find(Boolean);
  const other = cmd ? seat("sic", "student", "pic") : seat("pic", "sic", "student");
  if (!other) return null;
  const me: CockpitPilot = { name: clean(self) || null, self: true, pf: !f.isFstd && f.pilotFlying };
  const them: CockpitPilot = { name: other.name, self: false, pf: !f.isFstd && !f.pilotFlying, ...(other.seat === "student" ? { student: true } : {}) };
  return { pilots: cmd ? [me, them] : [them, me], more: crew.filter((p) => p !== other) };
}

/** The names on a flight, for the logbook's search. */
export const crewNames = (f: Pick<Flight, "function" | "picName" | "crew">): string => [f.picName, ...(f.crew ?? []).map((m) => m.name)].filter(Boolean).join(" ");

/* ---------- The flight form ---------- */

/** What the form shows of the crew: the first officer and the student when in command, and the others. */
export function crewFields(f: Pick<Flight, "function" | "crew">): { second: string; student: string; others: string } {
  const crew = (f.crew ?? []).filter((m) => clean(m?.name));
  const second = inCommand(f.function) ? crew.find((m) => SIC_ROLE.test(m.role)) : undefined;
  const student = inCommand(f.function) ? crew.find((m) => STUDENT_ROLE.test(m.role)) : undefined;
  return { second: clean(second?.name), student: clean(student?.name), others: crew.filter((m) => m !== second && m !== student && !PIC_ROLE.test(m.role)).map((m) => clean(m.name)).join(", ") };
}

/** The crew list to save from the form. Members already there keep their role; new ones are "SIC", "STUDENT", or "CREW" for the others. */
export function crewFromFields(
  before: readonly CrewMember[] | undefined,
  v: { function: PilotFunction; second?: string; student?: string; others?: string; picChanged?: boolean },
): CrewMember[] {
  const old = (before ?? []).filter((m) => clean(m?.name));
  const roleOf = (name: string) => old.find((m) => personKey(m.name) === personKey(name) && !PIC_ROLE.test(m.role))?.role;
  const out: CrewMember[] = [];
  const add = (name: string, role: string) => {
    if (personKey(name) && !out.some((m) => personKey(m.name) === personKey(name))) out.push({ name, role });
  };
  // the captain of the roster stays until the pilot writes another name
  if (!v.picChanged) for (const m of old) if (PIC_ROLE.test(m.role)) out.push({ ...m });
  const second = clean(v.second);
  if (inCommand(v.function) && second) {
    const r = roleOf(second);
    add(second, r && SIC_ROLE.test(r) ? r : "SIC");
  }
  const student = clean(v.student);
  if (inCommand(v.function) && student) {
    const r = roleOf(student);
    add(student, r && STUDENT_ROLE.test(r) ? r : "STUDENT");
  }
  for (const n of (v.others ?? "").split(/[,;\n]+/)) {
    const name = clean(n);
    if (name) add(name, roleOf(name) ?? "CREW");
  }
  return out;
}

/* ---------- Statistics ---------- */

export interface CrewStat {
  key: string;
  /** the way the name is written most often */
  name: string;
  /** every way it is written */
  names: string[];
  flights: number;
  minutes: number;
  sims: number;
  simMin: number;
  first: string;
  last: string;
  /** flights where they were in command, first officer, student, or another crew member */
  asPic: number;
  asSic: number;
  asStudent: number;
  asOther: number;
  /** who was flying, on the flights with two pilots or more where they were one of the pilots */
  myPf: number;
  theirPf: number;
  /** latest first */
  list: Flight[];
}

/** Everyone the pilot flew with, the most flights first. */
export function crewStats(flights: readonly Flight[], self?: string): CrewStat[] {
  const by = new Map<string, CrewStat & { count: Map<string, number> }>();
  for (const f of flights) {
    if (f.deletedAt) continue;
    for (const p of crewOf(f, self)) {
      const key = personKey(p.name);
      let s = by.get(key);
      if (!s) by.set(key, (s = { key, name: p.name, names: [], flights: 0, minutes: 0, sims: 0, simMin: 0, first: f.date, last: f.date, asPic: 0, asSic: 0, asStudent: 0, asOther: 0, myPf: 0, theirPf: 0, list: [], count: new Map() }));
      s.count.set(p.name, (s.count.get(p.name) ?? 0) + 1);
      if (f.isFstd) (s.sims++, (s.simMin += f.fstdMin || 0));
      else (s.flights++, (s.minutes += f.totalMin || 0));
      if (f.date < s.first) s.first = f.date;
      if (f.date > s.last) s.last = f.date;
      if (p.seat === "pic") s.asPic++;
      else if (p.seat === "sic") s.asSic++;
      else if (p.seat === "student") s.asStudent++;
      else s.asOther++;
      const role = p.seat === "other" ? null : pfOrPm(f);
      if (role === "PF") s.myPf++;
      else if (role) s.theirPf++;
      s.list.push(f);
    }
  }
  return [...by.values()]
    .map(({ count, ...s }) => {
      const names = [...count].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0])).map(([n]) => n);
      return { ...s, name: names[0]!, names, list: s.list.sort((a, b) => (b.outUtc ?? b.date).localeCompare(a.outUtc ?? a.date)) };
    })
    .sort((a, b) => b.flights + b.sims - (a.flights + a.sims) || b.last.localeCompare(a.last) || a.name.localeCompare(b.name));
}

/** The names already in the logbook that match what is typed, for the form's suggestions. */
export function searchCrew(text: string, people: readonly Pick<CrewStat, "key" | "name">[], limit = 5): string[] {
  const q = words(text);
  if (!q.length) return [];
  return people
    .filter((p) => {
      const w = p.key.split(" ");
      return q.every((x) => w.some((y) => y.startsWith(x)));
    })
    .slice(0, limit)
    .map((p) => p.name);
}

/* ---------- Two names, one person ---------- */

const isCode = (w: readonly string[]) => w.some((x) => /\d/.test(x));

/** The short name can stand for the long one: each word is one of its words or its initial, with one whole word in common. */
function standsFor(short: readonly string[], long: readonly string[]): boolean {
  if (!short.length || short.length > long.length || isCode(short) || isCode(long)) return false;
  const left = [...long];
  let whole = 0;
  let initials = 0;
  for (const x of [...short].sort((a, b) => b.length - a.length)) {
    let i = left.indexOf(x);
    if (i >= 0) whole += x.length > 2 ? 1 : 0;
    else {
      i = x.length === 1 ? left.findIndex((y) => y.startsWith(x)) : -1;
      if (i < 0) return false;
      initials++;
    }
    left.splice(i, 1);
  }
  return whole > 0 && (short.length < long.length || initials > 0);
}

/** One letter wrong, missing or too many. */
function oneLetterOff(a: string, b: string): boolean {
  if (a === b || Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}
/** The same first name and a surname one letter off, or the other way round: a slip of the keyboard. */
const typo = (a: readonly string[], b: readonly string[]) => {
  if (a.length < 2 || a.length !== b.length || isCode(a) || isCode(b)) return false;
  const x = a.filter((w) => !b.includes(w));
  const y = b.filter((w) => !a.includes(w));
  return x.length === 1 && y.length === 1 && oneLetterOff(x[0]!, y[0]!);
};

export interface MergeSuggestion {
  /** stable, to remember that the pilot said "not the same person" */
  id: string;
  from: CrewStat;
  into: CrewStat;
}

/** Names that look like the same person. A short name that could be two different people is left to the pilot. */
export function mergeSuggestions(people: readonly CrewStat[], dismissed: readonly string[] = []): MergeSuggestion[] {
  const w = new Map(people.map((p) => [p.key, words(p.name)]));
  const out: MergeSuggestion[] = [];
  const paired = new Set<string>();
  for (const p of people) {
    const mine = w.get(p.key)!;
    const full = people.filter((o) => o !== p && standsFor(mine, w.get(o.key)!));
    if (full.length) {
      const best = [...full].sort((a, b) => w.get(b.key)!.join("").length - w.get(a.key)!.join("").length)[0]!;
      if (full.some((o) => o !== best && !standsFor(w.get(o.key)!, w.get(best.key)!))) continue;
      out.push({ id: `${p.key}>${best.key}`, from: p, into: best });
      continue;
    }
    const near = people.filter((o) => o !== p && typo(mine, w.get(o.key)!));
    if (near.length !== 1 || paired.has(p.key)) continue;
    // the list is sorted: the first of the two is the one flown with most
    paired.add(near[0]!.key);
    out.push({ id: `${near[0]!.key}>${p.key}`, from: near[0]!, into: p });
  }
  return out.filter((s) => !dismissed.includes(s.id));
}

export interface CrewMerge {
  /** the flights to save (updatedAt left to the caller) */
  changed: Flight[];
  /** among them, signed flights: the PIC column stays as signed, only the crew list changes */
  signed: number;
}

/** Writes one name on every flight of these people (keys from crewStats). */
export function mergeCrew(flights: readonly Flight[], keys: readonly string[], name: string): CrewMerge {
  const to = clean(name);
  const who = new Set(keys);
  const changed: Flight[] = [];
  let signed = 0;
  if (!personKey(to)) return { changed, signed };
  for (const f of flights) {
    if (f.deletedAt) continue;
    let touched = false;
    let crew: CrewMember[] = [];
    for (const m of f.crew ?? []) {
      const hit = who.has(personKey(m.name ?? ""));
      if (hit && m.name !== to) touched = true;
      const next = hit ? { ...m, name: to } : m;
      if (hit && crew.some((x) => x.name === to && x.role === m.role)) touched = true;
      else crew.push(next);
    }
    let picName = f.picName;
    if (f.function !== "PIC" && picName && who.has(personKey(picName)) && picName !== to) {
      if (!f.signatureId) ((picName = to), (touched = true));
      else if (!crew.some((m) => m.role === "PIC")) ((crew = [{ name: to, role: "PIC" }, ...crew]), (touched = true));
    }
    if (!touched) continue;
    if (f.signatureId) signed++;
    changed.push({ ...f, picName, crew });
  }
  return { changed, signed };
}
