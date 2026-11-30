import { auditLogbook, type AuditIssue } from "./audit";
import { computeCurrency, type CurrencyItem } from "./currency";
import { analyseFtl, buildDutyPeriods, DEFAULT_FTL_SETTINGS, FTL_LIMITS, type FtlReport, type FtlSettings } from "./ftl";
import { licenseStatus } from "./licenses";
import { frameworkOf } from "./regulators";
import { computeRecency } from "./recency";
import { addDays } from "./time";
import { dashboardPeriods, groupTotals, openingTotals, sumFlights, type GroupKey, type Totals } from "./totals";
import type { AircraftType, Airport, Flight, License, Locale, OpeningBalance, Pilot, RegulatoryFramework, RosterEvent } from "./types";

/**
 * Roger, the in-app assistant: the tools it may call. The server runs the conversation with Claude; every tool
 * that reads the logbook runs here, on the pilot's device, with the app's own calculations (the same numbers as
 * the screens), and only its result goes back. `weather` runs on the server; `answer` ends the turn.
 */

/** What the app hands Roger: the logbook and what the app already computed, exactly as its screens show it. */
export interface RogerContext {
  today: string;
  locale: Locale;
  framework: RegulatoryFramework;
  flights: Flight[];
  balances: OpeningBalance[];
  /** recency items as the app shows them (types, classes, night, IFR) */
  currency?: CurrencyItem[];
  /** the FTL report of the FTL screen, when the pilot has it (Max) */
  ftl?: FtlReport | null;
  audit?: AuditIssue[];
  licences?: { kind: string; code: string; validUntil?: string | null }[];
  /** a few settings, read-only (time display, default function, home base…) */
  settings?: Record<string, string | number | boolean | undefined>;
  /** the roster (duties around the question's dates) */
  roster?: { id: string; kind: string; startUtc: string; endUtc: string; depIcao?: string; arrIcao?: string; registration?: string; aircraftType?: string; flightNumber?: string; logged: boolean }[];
  /** actual times of an aircraft's flights on a day (ADS-B, then FlightAware): the app's /api/flight-lookup */
  lookupFlights?: (registration: string, date: string) => Promise<unknown>;
}

/** The tool names the app executes. */
export const ROGER_CLIENT_TOOLS = ["logbook_totals", "totals_by", "find_flights", "recency", "ftl_status", "audit_summary", "licences", "app_help", "roster_duties", "flight_lookup"] as const;
export type RogerClientTool = (typeof ROGER_CLIENT_TOOLS)[number];
export const isRogerClientTool = (n: string): n is RogerClientTool => (ROGER_CLIENT_TOOLS as readonly string[]).includes(n);

export type RogerCategory = "logbook" | "app" | "aviation" | "weather" | "off_topic";

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });
const str = (description: string, extra: Record<string, unknown> = {}) => ({ type: "string", description, ...extra });
const DATE = "YYYY-MM-DD";

/** Tool definitions for the Messages API (sorted and frozen: the prompt cache depends on them being identical). */
export const ROGER_TOOLS = [
  {
    name: "logbook_totals",
    description:
      "Totals of the pilot's logbook for a period, optionally filtered. Returns block time, PIC, co-pilot, multi-pilot, night, IFR, cross-country, instructor times (H:MM), take-offs, landings, approaches and the number of flights. Period 'all' includes the opening balances carried from a previous logbook, unless a filter is set.",
    input_schema: obj(
      {
        period: str("all, last28d, last90d, last12m, thisYear or range", { enum: ["all", "last28d", "last90d", "last12m", "thisYear", "range"] }),
        from: str(`first day of a range, ${DATE}`),
        to: str(`last day of a range, ${DATE}`),
        aircraftType: str("ICAO type designator, e.g. A320, C172"),
        registration: str("aircraft registration, e.g. F-HGDX"),
        role: str("pilot function on the flight", { enum: ["PIC", "SIC", "PICUS", "DUAL", "FI", "FE"] }),
      },
      ["period"],
    ),
  },
  {
    name: "totals_by",
    description: "Block time and flight count grouped by aircraft type, registration, pilot function, year, month or airport, largest first.",
    input_schema: obj({ dimension: str("grouping", { enum: ["aircraftType", "registration", "function", "year", "month", "airport"] }), limit: { type: "integer", description: "at most 20" } }, ["dimension"]),
  },
  {
    name: "find_flights",
    description: "Flights of the logbook matching criteria, most recent first (at most 15). Each with date, route, type, registration, flight number, function, block and night time.",
    input_schema: obj({
      from: str(`first day, ${DATE}`),
      to: str(`last day, ${DATE}`),
      airport: str("ICAO code of departure or arrival"),
      aircraftType: str("ICAO type designator"),
      registration: str("aircraft registration"),
      flightNumber: str("flight number or callsign, e.g. SKY6323"),
      nightOnly: { type: "boolean", description: "only flights with night time" },
      limit: { type: "integer", description: "at most 15" },
    }),
  },
  {
    name: "recency",
    description:
      "Recent experience as the app computes it: passengers (3 take-offs and landings in 90 days, EASA FCL.060(b) / FAA 61.57), night, IFR, per type or class rating, with counts, validity and the last day each privilege holds.",
    input_schema: obj({}),
  },
  {
    name: "ftl_status",
    description: "Flight and duty time limitations as the app's FTL screen computes them: cumulative duty (7, 14, 28 days), flight time (28 days, calendar year, 12 months) against the limits, and the exceedances found. Indicative only.",
    input_schema: obj({}),
  },
  {
    name: "audit_summary",
    description: "The logbook audit: the issues found (overlaps, duplicates, inconsistent times, night above total, broken continuity…), counted by kind, with up to 10 examples.",
    input_schema: obj({}),
  },
  { name: "licences", description: "The pilot's licences, ratings and medical with their expiry dates and the days left.", input_schema: obj({}) },
  {
    name: "app_help",
    description: "How to do something in Geardown (where a feature is, what it does). Topics: add_flight, import, export, signature, recency, ftl, roster, layovers, audit, licences, subscription, data, settings, faa_endorsements, roger.",
    input_schema: obj({ topic: str("one of the topics") }, ["topic"]),
  },
  {
    name: "roster_duties",
    description: "The pilot's roster between two dates: flights (with times, airports, registration, flight number), positioning, simulator, standby, days off; and whether each flight is already in the logbook.",
    input_schema: obj({ from: str(`first day, ${DATE}`), to: str(`last day, ${DATE}`) }, ["from", "to"]),
  },
  {
    name: "flight_lookup",
    description: "Actual times (off-block, take-off, landing, on-block, UTC), airports and callsign of an aircraft's flights on a day, from its ADS-B trace and FlightAware. Needs the registration. Use it to fill a flight the pilot wants to log.",
    input_schema: obj({ registration: str("aircraft registration, e.g. F-HGDX"), date: str(DATE) }, ["registration", "date"]),
  },
  {
    name: "weather",
    description: "Current METAR and TAF of an aerodrome (aviationweather.gov), raw, with the issue time and its age in minutes.",
    input_schema: obj({ icao: str("4-letter ICAO code, e.g. LFPG") }, ["icao"]),
  },
  {
    name: "answer",
    description:
      "Give your final answer to the pilot. Always end with this tool, exactly once. category: logbook (their data), app (how Geardown works), aviation (general aviation knowledge or regulations), weather, off_topic (anything else: then text is only the fixed refusal).",
    input_schema: obj(
      {
        category: str("what the question is about", { enum: ["logbook", "app", "aviation", "weather", "off_topic"] }),
        text: str("the answer, in the pilot's language, plain text, short"),
        sources: { type: "array", items: { type: "string" }, description: "where the facts come from: app screens (e.g. 'Logbook totals'), regulation references, 'METAR LFPG 301030Z'" },
        ideaForTeam: str("only when the pilot asked for something Geardown cannot do yet: the feature idea in one sentence"),
        flightDraft: {
          type: "object",
          description: "when the pilot asked to log a flight: the flight to prefill in the New flight form (the pilot checks and saves it). Times HH:MM UTC.",
          properties: {
            date: str(DATE),
            depIcao: str("departure ICAO"),
            arrIcao: str("arrival ICAO"),
            out: str("off-block HH:MM UTC"),
            off: str("take-off HH:MM UTC"),
            on: str("landing HH:MM UTC"),
            in: str("on-block HH:MM UTC"),
            registration: str("registration"),
            aircraftType: str("ICAO type designator"),
            flightNumber: str("flight number or callsign"),
            rosterEventId: str("the roster duty it comes from, when any"),
          },
          required: ["date"],
          additionalProperties: false,
        },
      },
      ["category", "text"],
    ),
  },
] as const;

/** H:MM from minutes. */
export const hm = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, "0")}`;

function totalsView(t: Totals) {
  return {
    flights: t.flights,
    block: hm(t.totalMin),
    pic: hm(t.picMin),
    picus: hm(t.picusMin),
    copilot: hm(t.copilotMin),
    dual: hm(t.dualMin),
    instructor: hm(t.instructorMin),
    multiPilot: hm(t.multiPilotMin),
    singlePilotSE: hm(t.singlePilotSeMin),
    singlePilotME: hm(t.singlePilotMeMin),
    night: hm(t.nightMin),
    ifr: hm(t.ifrMin),
    crossCountry: hm(t.xcMin),
    takeoffs: { day: t.takeoffsDay, night: t.takeoffsNight },
    landings: { day: t.landingsDay, night: t.landingsNight },
    simulator: { sessions: t.fstdSessions, time: hm(t.fstdMin) },
  };
}

const live = (ctx: RogerContext) => ctx.flights.filter((f) => !f.deletedAt);
const up = (v: unknown) => (typeof v === "string" ? v.trim().toUpperCase() : "");
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

const HELP: Record<string, string> = {
  add_flight: "Logbook › + (New flight). Type the registration: Geardown fills the aircraft, airports and times it finds (ADS-B). 'I'm flying now' stamps off-block, take-off, landing and on-block. Night time is computed from the route (civil twilight).",
  import: "Logbook › Import: airline statements (Air France EP4/EP5), LogTen, Leon and other apps, CSV, Excel, photos of paper pages. Every flight is shown for review before saving; an import can be undone.",
  export: "Logbook › Export (web) or Account › Export (iPhone): PDF in EASA, FAA, CASA, UK CAA or Transport Canada layout, CSV, Excel, and the complete data (JSON) from Settings › My data.",
  signature: "Open a flight › Signature: your instructor or captain signs on screen or through a link sent to them. A signed flight is locked.",
  recency: "Dashboard and Documents: take-offs and landings in the last 90 days per type or class, night and IFR, with the last day each privilege holds and reminders.",
  ftl: "FTL screen (Max plan): duty and flight time against EASA ORO.FTL or EU-OPS Subpart Q limits, from the logbook and the roster. Set the home base and the scheme in the FTL settings. Indicative only.",
  roster: "Roster (Max plan): add your calendar link (iCloud, Google, Outlook, crew portal) or an .ics / PDF file. Duties become flights to confirm after landing.",
  layovers: "Layovers (Max plan): METAR, TAF, local time, hotel, contacts and places around, for each night away.",
  audit: "Logbook › Audit (Max plan): overlaps, duplicates, inconsistent times, night above total, broken continuity, each with its reason and a link to the flight.",
  licences: "Documents: licences, ratings and medical with expiry dates; reminders before they expire. A photo or PDF can be read automatically (Max).",
  subscription: "Account › Subscription: Basic (logbook, imports, exports, signatures, recency) or Max (adds roster, FTL, layovers, radar, audit, jobs, CV and Roger's full allowance). 30-day trial without a card.",
  data: "Settings › My data: download all your data (JSON) or delete your account. Your logbook stays readable and exportable even without a subscription.",
  settings: "Settings: language (English, French, Spanish, German), time display (H:MM or decimal), regulatory framework, default function and IFR, reminders, appearance.",
  faa_endorsements: "Endorsements: the 96 sample endorsements of FAA AC 61-65K, signed by the instructor on screen or by link, and the Form 8710-1 table computed from the logbook.",
  roger: "Roger answers questions about your logbook, Geardown and aviation (including METAR and TAF). It cannot change your data. Each question counts towards your monthly allowance; conversations stay on your device.",
};

/** Runs one of Roger's logbook tools on the device. Returns a JSON string (kept short). */
export function runRogerTool(name: string, input: Record<string, unknown>, ctx: RogerContext): string {
  const out = (v: unknown) => JSON.stringify(v).slice(0, 12_000);
  const flights = live(ctx);
  switch (name) {
    case "logbook_totals": {
      const type = up(input.aircraftType);
      const reg = up(input.registration).replace(/-/g, "");
      const role = up(input.role);
      let from: string | undefined;
      let to: string | undefined = ctx.today;
      switch (input.period) {
        case "last28d": from = addDays(ctx.today, -27); break;
        case "last90d": from = addDays(ctx.today, -89); break;
        case "last12m": from = addDays(ctx.today, -364); break;
        case "thisYear": from = `${ctx.today.slice(0, 4)}-01-01`; break;
        case "range": from = day(input.from); to = day(input.to) ?? ctx.today; break;
        default: to = undefined;
      }
      const filtered = !!(type || reg || role);
      const sel = flights.filter(
        (f) =>
          (!from || f.date >= from) &&
          (!to || f.date <= to) &&
          (!type || up(f.aircraftTypeIcao) === type) &&
          (!reg || up(f.registration).replace(/-/g, "") === reg) &&
          (!role || f.function === role),
      );
      const withOpening = input.period === "all" && !filtered;
      const base = withOpening ? openingTotals(ctx.balances.filter((b) => !b.deletedAt)) : undefined;
      const t = sumFlights(sel, base);
      return out({ period: input.period, from, to, filters: { aircraftType: type || undefined, registration: input.registration || undefined, role: role || undefined }, includesOpeningBalances: withOpening && !!base?.totalMin, totals: totalsView(t) });
    }
    case "totals_by": {
      const map: Record<string, GroupKey> = { aircraftType: "aircraftTypeIcao", registration: "registration", function: "function", year: "year", month: "month", airport: "airport" };
      const key = map[String(input.dimension)] ?? "aircraftTypeIcao";
      const limit = Math.min(20, Math.max(1, Number(input.limit) || 10));
      return out(groupTotals(flights, key).slice(0, limit).map((g) => ({ key: g.key, block: hm(g.minutes), flights: g.flights })));
    }
    case "find_flights": {
      const from = day(input.from);
      const to = day(input.to);
      const ap = up(input.airport);
      const type = up(input.aircraftType);
      const reg = up(input.registration).replace(/-/g, "");
      const fn = up(input.flightNumber).replace(/\s/g, "");
      const limit = Math.min(15, Math.max(1, Number(input.limit) || 10));
      const sel = flights
        .filter(
          (f) =>
            (!from || f.date >= from) &&
            (!to || f.date <= to) &&
            (!ap || f.depIcao === ap || f.arrIcao === ap) &&
            (!type || up(f.aircraftTypeIcao) === type) &&
            (!reg || up(f.registration).replace(/-/g, "") === reg) &&
            (!fn || up(f.flightNumber).replace(/\s/g, "").includes(fn)) &&
            (!input.nightOnly || f.nightMin > 0),
        )
        .sort((a, b) => (b.outUtc ?? b.date).localeCompare(a.outUtc ?? a.date));
      return out({
        matching: sel.length,
        flights: sel.slice(0, limit).map((f) => ({
          date: f.date,
          route: `${f.depIcao}-${f.arrIcao}`,
          type: f.isFstd ? `FSTD ${f.fstdType ?? ""}`.trim() : f.aircraftTypeIcao,
          registration: f.registration,
          flightNumber: f.flightNumber,
          function: f.function,
          block: hm(f.isFstd ? f.fstdMin : f.totalMin),
          night: f.nightMin ? hm(f.nightMin) : undefined,
          landings: f.landingsDay + f.landingsNight || undefined,
        })),
      });
    }
    case "recency": {
      const r = computeRecency(flights, ctx.today);
      return out({
        framework: ctx.framework,
        today: ctx.today,
        lastFlight: r.lastFlightDate,
        daysSinceLastFlight: r.daysSinceLastFlight,
        items: (ctx.currency ?? []).map((i) => ({ kind: i.kind, rating: i.group, takeoffs: i.takeoffs, landings: i.landings, required: i.required, valid: i.valid, lastValidDay: i.validUntil })),
        overall: { passengers: r.passengers, night: r.night, hud: r.hud },
      });
    }
    case "ftl_status": {
      const f = ctx.ftl;
      if (!f) return out({ available: false, reason: "No FTL data on this device (Max plan, or no duties yet)." });
      const c = f.cumulative;
      const lim = (v: number, l: number) => ({ actual: hm(v), limit: hm(l), percent: Math.round((v / l) * 100) });
      return out({
        regime: f.regime === "subq" ? "EU-OPS Subpart Q" : "EASA ORO.FTL",
        missingHomeBase: f.missingBase,
        duty: { last7d: lim(c.duty7d, FTL_LIMITS.duty7d), last14d: lim(c.duty14d, FTL_LIMITS.duty14d), last28d: lim(c.duty28d, FTL_LIMITS.duty28d) },
        flight: { last28d: lim(c.flight28d, FTL_LIMITS.flight28d), calendarYear: lim(c.flightYear, FTL_LIMITS.flightYear), last12m: lim(c.flight12m, FTL_LIMITS.flight12m) },
        exceedances: f.violations.length,
        note: "Indicative: the operator's FTL scheme and tools prevail.",
      });
    }
    case "audit_summary": {
      const issues = ctx.audit;
      if (!issues) return out({ available: false, reason: "The audit has not run on this device (Max plan)." });
      const byCode: Record<string, number> = {};
      for (const i of issues) byCode[i.code] = (byCode[i.code] ?? 0) + 1;
      const byId = new Map(flights.map((f) => [f.id, f]));
      return out({
        issues: issues.length,
        errors: issues.filter((i) => i.severity === "error").length,
        byKind: byCode,
        examples: issues.slice(0, 10).map((i) => {
          const f = byId.get(i.flightId);
          return { kind: i.code, severity: i.severity, flight: f ? `${f.date} ${f.depIcao}-${f.arrIcao}` : undefined, details: i.params };
        }),
      });
    }
    case "licences":
      return out(
        (ctx.licences ?? []).map((l) => ({
          kind: l.kind,
          name: l.code,
          validUntil: l.validUntil ?? undefined,
          daysLeft: l.validUntil ? Math.round((Date.parse(l.validUntil) - Date.parse(ctx.today)) / 86_400_000) : undefined,
        })),
      );
    case "roster_duties": {
      const from = day(input.from) ?? ctx.today;
      const to = day(input.to) ?? from;
      const list = (ctx.roster ?? []).filter((e) => e.startUtc.slice(0, 10) >= from && e.startUtc.slice(0, 10) <= to).slice(0, 30);
      if (!ctx.roster) return out({ available: false, reason: "No roster on this device (Max plan)." });
      return out(list.map((e) => ({ id: e.id, kind: e.kind, date: e.startUtc.slice(0, 10), start: e.startUtc.slice(11, 16), end: e.endUtc.slice(11, 16), route: e.depIcao && e.arrIcao ? `${e.depIcao}-${e.arrIcao}` : undefined, registration: e.registration, aircraftType: e.aircraftType, flightNumber: e.flightNumber, alreadyLogged: e.logged || undefined })));
    }
    case "app_help": {
      const t = String(input.topic ?? "").toLowerCase();
      return out({ topic: t, help: HELP[t] ?? `Unknown topic. Topics: ${Object.keys(HELP).join(", ")}.` });
    }
    default:
      return out({ error: `unknown tool ${name}` });
  }
}

/** runRogerTool, plus the tools that need the network (flight_lookup). */
export async function runRogerToolAsync(name: string, input: Record<string, unknown>, ctx: RogerContext): Promise<string> {
  if (name !== "flight_lookup") return runRogerTool(name, input, ctx);
  const reg = typeof input.registration === "string" ? input.registration.trim().toUpperCase() : "";
  const date = day(input.date);
  if (!reg || !date) return JSON.stringify({ error: "Give the registration and the date." });
  if (!ctx.lookupFlights) return JSON.stringify({ error: "Flight lookup is not available here." });
  try {
    return JSON.stringify(await ctx.lookupFlights(reg, date)).slice(0, 8_000);
  } catch {
    return JSON.stringify({ error: "The lookup failed. Try again later." });
  }
}

/* ---------- conversation, as the app holds it ---------- */

/** One message of the conversation, in the Messages API shape (the server signs the whole history). */
export interface RogerMessage {
  role: "user" | "assistant";
  content: string | Record<string, unknown>[];
}
export interface RogerToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}
/** A flight Roger prepared: the app opens the New flight form with it; nothing is saved until the pilot does. */
export interface RogerFlightDraft {
  date: string;
  depIcao?: string;
  arrIcao?: string;
  out?: string;
  off?: string;
  on?: string;
  in?: string;
  registration?: string;
  aircraftType?: string;
  flightNumber?: string;
  rosterEventId?: string;
}

/** Only well-formed fields of a draft (dates, ICAO codes, HH:MM times) are kept. */
export function cleanFlightDraft(raw: unknown): RogerFlightDraft | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const date = day(r.date);
  if (!date) return undefined;
  const icao = (v: unknown) => (typeof v === "string" && /^[A-Z0-9]{3,4}$/.test(v.trim().toUpperCase()) ? v.trim().toUpperCase() : undefined);
  const time = (v: unknown) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.trim()) ? v.trim() : undefined);
  const text = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined);
  return {
    date,
    depIcao: icao(r.depIcao),
    arrIcao: icao(r.arrIcao),
    out: time(r.out),
    off: time(r.off),
    on: time(r.on),
    in: time(r.in),
    registration: text(r.registration, 12)?.toUpperCase(),
    aircraftType: text(r.aircraftType, 6)?.toUpperCase(),
    flightNumber: text(r.flightNumber, 12)?.toUpperCase(),
    rosterEventId: text(r.rosterEventId, 64),
  };
}

/** What /api/roger returns. */
export interface RogerReply {
  history: RogerMessage[];
  sig: string;
  /** tools the app must run, then post back */
  toolCalls?: RogerToolCall[];
  answer?: { category: RogerCategory; text: string; sources?: string[]; ideaForTeam?: string; refused?: boolean; flightDraft?: RogerFlightDraft };
  usage?: { used: number; limit: number; paused?: boolean };
  error?: "quota" | "paused" | "plan" | "disabled" | "conversation_full" | "busy" | "upstream" | "bad_request" | "unauthorized" | "not_configured";
}

/** Questions per month by plan. */
export const ROGER_QUOTA = { premium: 50, basic: 5, trial: 5 } as const;
/** After this many off-topic questions in a day, Roger pauses until the next day. */
export const ROGER_MAX_REFUSALS_PER_DAY = 3;
/** Questions per conversation before it starts afresh. */
export const ROGER_MAX_TURNS = 10;

/** The conversation as the app keeps it (in memory only). */
export interface RogerSession {
  history: RogerMessage[];
  sig: string;
}
export const emptyRogerSession = (): RogerSession => ({ history: [], sig: "" });

/**
 * One question, from the app's side: sends it, runs on the device every logbook tool Roger asks for, sends the
 * results back, until the answer (or an error) comes. `post` calls /api/roger with the pilot's token.
 */
export async function askRoger(
  question: string,
  session: RogerSession,
  ctx: RogerContext,
  post: (body: Record<string, unknown>) => Promise<RogerReply>,
): Promise<{ reply: RogerReply; session: RogerSession }> {
  const base = { locale: ctx.locale, framework: ctx.framework, today: ctx.today };
  let reply = await post({ ...base, history: session.history, sig: session.sig, question });
  for (let i = 0; i < 6 && reply.toolCalls?.length && reply.history; i++) {
    const toolResults = await Promise.all(reply.toolCalls.map(async (c) => ({ id: c.id, content: await runRogerToolAsync(c.name, c.input ?? {}, ctx) })));
    reply = await post({ ...base, history: reply.history, sig: reply.sig, toolResults });
  }
  const next = reply.history && reply.sig ? { history: reply.history, sig: reply.sig } : session;
  return { reply, session: next };
}

/**
 * The context Roger works from, computed the way the app's screens compute it: recency per type or class (a valid
 * IR waives the EASA night requirement), the FTL report and the audit when the plan has them.
 */
export function buildRogerContext(o: {
  pilot: Pilot;
  flights: Flight[];
  balances: OpeningBalance[];
  licences: License[];
  types: AircraftType[];
  today: string;
  locale: Locale;
  /** airport lookup, for the audit (left out without it) */
  airports?: (icao: string) => Airport | undefined;
  max: boolean;
  ftlSettings?: FtlSettings;
  rosterEvents?: RosterEvent[];
  lookupFlights?: RogerContext["lookupFlights"];
}): RogerContext {
  const flights = o.flights.filter((f) => !f.deletedAt);
  const licences = o.licences.filter((l) => !l.deletedAt);
  const framework = frameworkOf(o.pilot);
  const holdsIr = licences.some((l) => /^(IR|EIR|CB-IR|BIR)\b/i.test(l.code.trim()) && licenseStatus(l, o.today).state !== "expired");
  const ftlSet: FtlSettings = o.ftlSettings ?? { ...DEFAULT_FTL_SETTINGS, regime: o.pilot.ftlRegime ?? "oro", homeBaseIcao: o.pilot.homeBaseIcao };
  return {
    today: o.today,
    locale: o.locale,
    framework,
    flights,
    balances: o.balances,
    currency: computeCurrency(flights, o.today, { framework, types: o.types, holdsIr }),
    ftl: o.max ? analyseFtl(buildDutyPeriods(flights, ftlSet), new Date().toISOString(), ftlSet) : null,
    audit: o.max && o.airports ? auditLogbook(flights, { today: o.today, airports: o.airports }) : undefined,
    licences: licences.map((l) => ({ kind: l.kind, code: l.code, validUntil: l.validUntil })),
    settings: { timeDisplay: o.pilot.timeDisplay, defaultFunction: o.pilot.defaultFunction, homeBase: o.pilot.homeBaseIcao, framework },
    roster: o.rosterEvents
      ?.filter((e) => !e.deletedAt)
      .map((e) => ({ id: e.id, kind: e.kind, startUtc: e.startUtc, endUtc: e.endUtc, depIcao: e.depIcao, arrIcao: e.arrIcao, registration: e.aircraftReg, aircraftType: e.aircraftTypeIcao, flightNumber: e.flightNumber, logged: !!e.flightId })),
    lookupFlights: o.lookupFlights,
  };
}
