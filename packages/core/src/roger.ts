import { auditLogbook, type AuditIssue } from "./audit";
import { computeCurrency, type CurrencyItem } from "./currency";
import { analyseFtl, buildDutyPeriods, DEFAULT_FTL_SETTINGS, FTL_LIMITS, type FtlReport, type FtlSettings } from "./ftl";
import { licenseStatus } from "./licenses";
import { dashboardValue, dashboardWidgets, WIDGETS, widgetLabel, type WidgetId, type WidgetPlacement } from "./dashboard";
import { frameworkOf } from "./regulators";
import { computeRecency } from "./recency";
import { addDays } from "./time";
import { emptyRosterDay, rosterByDay, rosterCoverage } from "./rosterMonth";
import { dashboardPeriods, groupTotals, openingTotals, sumFlights, type GroupKey, type Totals } from "./totals";
import type { AircraftType, Airport, Flight, License, Locale, OpeningBalance, Pilot, RegulatoryFramework, RosterEvent } from "./types";
import { INTL_TAG } from "./types";
import { ACCENT_IDS, DARK_GROUND_IDS, LIGHT_GROUND_IDS, type AccentColor, type DarkGround, type LightGround, type Look } from "./look";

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
  /** the pilot's record, for the settings tool and to check proposals */
  pilot?: Pilot;
  /** the roster (duties around the question's dates) */
  roster?: { id: string; kind: string; startUtc: string; endUtc: string; depIcao?: string; arrIcao?: string; registration?: string; aircraftType?: string; flightNumber?: string; logged: boolean }[];
  /** airport lookup (names, time zones) */
  airports?: (icao: string) => Airport | undefined;
  /** actual times of an aircraft's flights on a day (ADS-B, then FlightAware): the app's /api/flight-lookup */
  lookupFlights?: (registration: string, date: string) => Promise<unknown>;
  /** the look of the app on this device, which Roger may change (the website has the theme only) */
  appearance?: RogerAppearance & { platform: "ios" | "web" };
}

/** The app's look: light or dark (or following the device), and on the iPhone the accent colour and dark backdrop. */
export const ROGER_THEMES = ["dark", "light", "system"] as const;
export const ROGER_ACCENTS = ACCENT_IDS;
/** the dark backgrounds, then the light ones (a light one puts the app in light mode) */
export const ROGER_BACKDROPS: (DarkGround | LightGround)[] = [...DARK_GROUND_IDS, ...LIGHT_GROUND_IDS];
export interface RogerAppearance {
  theme?: (typeof ROGER_THEMES)[number];
  accent?: AccentColor;
  backdrop?: DarkGround | LightGround;
}

/** The tool names the app executes. */
export const ROGER_CLIENT_TOOLS = ["logbook_totals", "totals_by", "find_flights", "recency", "ftl_status", "audit_summary", "licences", "app_help", "roster_duties", "flight_lookup", "settings_and_widgets"] as const;
export type RogerClientTool = (typeof ROGER_CLIENT_TOOLS)[number];
export const isRogerClientTool = (n: string): n is RogerClientTool => (ROGER_CLIENT_TOOLS as readonly string[]).includes(n);

/** The export formats Roger can open: a PDF layout ("pdf" is the pilot's own authority's), CSV or Excel. */
export const ROGER_EXPORT_FORMATS = ["pdf", "EASA", "UK", "FAA", "CASA", "TCCA", "SACAA", "HKCAD", "csv", "xlsx"] as const;
export type RogerExportFormat = (typeof ROGER_EXPORT_FORMATS)[number];
/** The part of the logbook: all of it, its last 3 pages, or the last 12 months (the export screens' own choices). */
export const ROGER_EXPORT_SCOPES = ["all", "lastPages", "last12Months"] as const;
export type RogerExportScope = (typeof ROGER_EXPORT_SCOPES)[number];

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
      simulatorOnly: { type: "boolean", description: "simulator sessions only" },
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
    description:
      "The pilot's roster, in time order: flights (departure and arrival with UTC and local times, flight number, registration, type), positioning, simulator, standby; and whether each flight is already in the logbook. daysOff lists the days off of the period as ranges: only those marked off or on leave on the roster. emptyDays lists the days with nothing on the roster in a month that has duties: they are NOT days off (a standby may simply be missing), so never call them so; say that nothing is on the roster on those days. Use it for 'my next flights', 'what am I flying on Friday', 'when is my next standby', 'when are my next days off' (for days off, look 45 days ahead). Without dates: from now on, the next 14 days. onlyFlights keeps flights only.",
    input_schema: obj({ from: str(`first day, ${DATE} (default: today)`), to: str(`last day, ${DATE} (default: 14 days after from)`), onlyFlights: { type: "boolean", description: "flights only" }, limit: { type: "integer", description: "at most 30" } }),
  },
  {
    name: "flight_lookup",
    description: "Actual times (off-block, take-off, landing, on-block, UTC), airports and callsign of an aircraft's flights on a day, from its ADS-B trace and FlightAware. Needs the registration. Use it to fill a flight the pilot wants to log.",
    input_schema: obj({ registration: str("aircraft registration, e.g. F-HGDX"), date: str(DATE) }, ["registration", "date"]),
  },
  {
    name: "settings_and_widgets",
    description: "The pilot's current settings (language, time display, default function, IFR and pilot-flying defaults, home base), the app's look on this device (theme; on the iPhone also accent colour and dark backdrop) and Overview widgets (in order, with size), plus the widgets that can be added.",
    input_schema: obj({}),
  },
  {
    name: "callsign_now",
    description: "An aircraft transmitting now (ADS-B) under an ATC callsign (e.g. SKY45KB, AFR12AB): registration, type, position, altitude, speed. Live only; then use flight_lookup with the registration for the times.",
    input_schema: obj({ callsign: str("ATC callsign") }, ["callsign"]),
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
        proposal: {
          type: "object",
          description:
            "when the pilot asked to change a setting, the app's look (theme, colours), the Overview widgets, to export, or to delete flights: the change to show with a button (nothing changes until they tap it). kind settings: only the keys to change. kind appearance: only the keys to change, among those settings_and_widgets says this device can change. kind widgets: the full new list in order. kind export: the format and the part of the logbook (the export screen opens with them chosen, the pilot taps Export). kind deleteFlights: the criteria of the flights to delete (check them first with find_flights, which takes the same criteria); all: true only when the pilot asked to delete every flight of the logbook.",
          properties: {
            kind: str("settings, appearance, widgets, export or deleteFlights", { enum: ["settings", "appearance", "widgets", "export", "deleteFlights"] }),
            deleteFlights: {
              type: "object",
              description: "the flights to delete, by the same criteria as find_flights",
              properties: {
                from: str(`first day, ${DATE}`),
                to: str(`last day, ${DATE}`),
                airport: str("ICAO code of departure or arrival"),
                aircraftType: str("ICAO type designator"),
                registration: str("aircraft registration"),
                flightNumber: str("flight number or callsign"),
                simulatorOnly: { type: "boolean", description: "simulator sessions only" },
                all: { type: "boolean", description: "every flight of the logbook, only when the pilot asked for all of them" },
              },
              additionalProperties: false,
            },
            appearance: {
              type: "object",
              properties: {
                theme: str("dark, light, or system (follows the device)", { enum: [...ROGER_THEMES] }),
                accent: str("accent colour: emerald (green, the default), azure (light blue), cobalt (blue), indigo, violet (purple), rose (pink), coral (pink-red), ruby (red), amber (orange), copper, gold, sand (beige), lime (yellow-green), mint (light green), lagoon (teal), platinum (grey)", { enum: [...ROGER_ACCENTS] }),
                backdrop: str("background. Dark ones: midnight (deep navy, the default), black, slate (grey-blue), navy (dark blue), forest (dark green), ocean (dark teal), plum (dark purple), mocha (dark brown). Light ones (they put the app in light mode): pearl (white, the default), paper (warm white), mist (cool grey), mint (pale green), sky (pale blue), blush (pale pink)", { enum: [...ROGER_BACKDROPS] }),
              },
              additionalProperties: false,
            },
            settings: {
              type: "object",
              properties: {
                locale: str("app language", { enum: ["en", "fr", "es", "de"] }),
                timeDisplay: str("hhmm or decimal", { enum: ["hhmm", "decimal"] }),
                defaultFunction: str("default pilot function", { enum: ["PIC", "SIC", "PICUS", "DUAL", "FI", "FE"] }),
                defaultIfr: str("IFR by default", { enum: ["never", "always", "ask"] }),
                defaultPilotFlying: str("pilot flying by default", { enum: ["always", "never", "alternate"] }),
                homeBaseIcao: str("home base ICAO"),
              },
              additionalProperties: false,
            },
            widgets: {
              type: "array",
              items: { type: "object", properties: { id: str("widget id"), size: str("s or l", { enum: ["s", "l"] }) }, required: ["id"], additionalProperties: false },
            },
            exportFormat: str(
              "the logbook layout of the PDF (EASA, UK CAA, FAA, CASA Australia, Transport Canada TCCA, SACAA South Africa, Hong Kong HKCAD), pdf for the pilot's own authority's layout when they named none, or csv or xlsx (Excel)",
              { enum: [...ROGER_EXPORT_FORMATS] },
            ),
            exportScope: str("the part of the logbook: all (the whole logbook, the default), lastPages (its last 3 pages, as in the paper layout), last12Months", { enum: [...ROGER_EXPORT_SCOPES] }),
          },
          required: ["kind"],
          additionalProperties: false,
        },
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

/** Criteria for flights of the logbook, as Roger writes them (find_flights, and a proposal to delete flights). */
export interface RogerFlightFilter {
  from?: string;
  to?: string;
  airport?: string;
  aircraftType?: string;
  registration?: string;
  flightNumber?: string;
  nightOnly?: boolean;
  /** simulator sessions only */
  simulatorOnly?: boolean;
  /** every flight of the logbook (a proposal to delete them all) */
  all?: boolean;
}

/** The live flights a filter names (the same rules for finding them and for deleting them). */
export function matchFlights<F extends Flight>(flights: F[], filter: RogerFlightFilter): F[] {
  const from = day(filter.from);
  const to = day(filter.to);
  const ap = up(filter.airport);
  const type = up(filter.aircraftType);
  const reg = up(filter.registration).replace(/-/g, "");
  const fn = up(filter.flightNumber).replace(/\s/g, "");
  return flights.filter(
    (f) =>
      !f.deletedAt &&
      (!from || f.date >= from) &&
      (!to || f.date <= to) &&
      (!ap || f.depIcao === ap || f.arrIcao === ap) &&
      (!type || up(f.aircraftTypeIcao) === type || up(f.fstdType).includes(type)) &&
      (!reg || up(f.registration).replace(/-/g, "") === reg) &&
      (!fn || up(f.flightNumber).replace(/\s/g, "").includes(fn)) &&
      (!filter.nightOnly || f.nightMin > 0) &&
      (!filter.simulatorOnly || f.isFstd),
  );
}

const HELP: Record<string, string> = {
  add_flight: "Logbook › + (New flight). Type the registration: Geardown fills the aircraft, airports and times it finds (ADS-B). 'I'm flying now' stamps off-block, take-off, landing and on-block. Night time is computed from the route (civil twilight).",
  import: "Logbook › Import: airline statements (Air France EP4/EP5), LogTen, Leon and other apps, CSV, Excel, photos of paper pages. Every flight is shown for review before saving; an import can be undone.",
  export: "Logbook › Export (web) or Account › Export (iPhone): PDF in the EASA, UK CAA, FAA, CASA, Transport Canada, SACAA or Hong Kong CAD layout, CSV or Excel; the whole logbook, its last 3 pages (as in the paper layout, with their page numbers and carried totals) or the last 12 months. The complete data (JSON) is in Settings › My data. Roger can open the export with the format and the part already chosen.",
  signature: "Open a flight › Signature: your instructor or captain signs on screen or through a link sent to them. A signed flight is locked.",
  recency: "Dashboard and Documents: take-offs and landings in the last 90 days per type or class, night and IFR, with the last day each privilege holds and reminders.",
  ftl: "FTL screen (Max plan): duty and flight time against EASA ORO.FTL or EU-OPS Subpart Q limits, from the logbook and the roster. Set the home base and the scheme in the FTL settings. Indicative only.",
  roster: "Roster (Max plan): add your calendar link (iCloud, Google, Outlook, crew portal) or an .ics / PDF file. Duties become flights to confirm after landing.",
  layovers: "Layovers (Max plan): METAR, TAF, local time, hotel, contacts and places around, for each night away.",
  audit: "Logbook › Audit (Max plan): overlaps, duplicates, inconsistent times, night above total, broken continuity, each with its reason and a link to the flight.",
  licences: "Documents: licences, ratings and medical with expiry dates; reminders before they expire. A photo or PDF can be read automatically (Max).",
  subscription: "Account › Subscription: Basic (logbook, imports, exports, signatures, recency) or Max (adds roster, FTL, layovers, radar, audit, jobs, CV and Roger, this assistant: 50 questions a month). 30-day trial without a card, with everything in Max and 5 questions to Roger.",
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
      const limit = Math.min(15, Math.max(1, Number(input.limit) || 10));
      const sel = matchFlights(flights, input as RogerFlightFilter)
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
      if (!ctx.roster) return out({ available: false, reason: "No roster on this device (Max plan), or none imported yet: Roster › add a calendar link or a file." });
      const from = day(input.from) ?? ctx.today;
      const to = day(input.to) ?? addDays(from, 14);
      const limit = Math.min(30, Math.max(1, Number(input.limit) || 30));
      // "from today": what has not ended yet (a flight in progress counts)
      const nowIso = new Date().toISOString();
      const list = ctx.roster
        .filter((e) => e.startUtc.slice(0, 10) >= from && e.startUtc.slice(0, 10) <= to && (from !== ctx.today || e.endUtc >= nowIso))
        .filter((e) => !input.onlyFlights || e.kind === "FLIGHT")
        .sort((a, b) => a.startUtc.localeCompare(b.startUtc))
        .slice(0, limit);
      const local = (iso: string, icao?: string) => {
        const tz = icao ? ctx.airports?.(icao)?.timezone : undefined;
        if (!tz) return undefined;
        try {
          return `${new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso))} (${tz})`;
        } catch {
          return undefined;
        }
      };
      return out({
        now: nowIso.slice(0, 16) + "Z",
        from,
        to,
        duties: list.map((e) => ({
          id: e.id,
          kind: e.kind,
          date: e.startUtc.slice(0, 10),
          startUtc: e.startUtc.slice(11, 16) + "Z",
          endUtc: e.endUtc.slice(11, 16) + "Z",
          startLocal: local(e.startUtc, e.depIcao),
          endLocal: local(e.endUtc, e.arrIcao ?? e.depIcao),
          route: e.depIcao && e.arrIcao ? `${e.depIcao}-${e.arrIcao}` : e.depIcao,
          flightNumber: e.flightNumber,
          registration: e.registration,
          aircraftType: e.aircraftType,
          alreadyLogged: e.logged || undefined,
        })),
        ...freeDaysIn(ctx.roster, from, to),
        note: list.length ? undefined : "Nothing on the roster in this period.",
      });
    }
    case "settings_and_widgets": {
      const p = ctx.pilot;
      if (!p) return out({ available: false });
      return out({
        settings: { locale: p.locale, timeDisplay: p.timeDisplay, defaultFunction: p.defaultFunction, defaultIfr: p.defaultIfr, defaultPilotFlying: p.defaultPilotFlying, homeBaseIcao: p.homeBaseIcao ?? null },
        appearance: ctx.appearance
          ? {
              ...ctx.appearance,
              changeable: ["theme", "accent", "backdrop"],
              note: "A dark background shows in dark mode and a light one in light mode: choosing one switches the app to that mode. The look is kept on the account, the same on the iPhone and the website.",
            }
          : null,
        widgets: dashboardWidgets(p).map((w) => ({ id: w.id, size: w.size, label: widgetLabel(w.id, "en") })),
        available: WIDGETS.map((w) => ({ id: w.id, sizes: w.sizes, label: w.label.en, maxPlan: !!w.max })),
      });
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

/** A change Roger proposes: shown before/after, applied only when the pilot taps Apply. */
export type RogerProposal =
  | { kind: "settings"; settings: Partial<Pick<Pilot, "locale" | "timeDisplay" | "defaultFunction" | "defaultIfr" | "defaultPilotFlying" | "homeBaseIcao">> }
  | { kind: "appearance"; appearance: RogerAppearance }
  | { kind: "deleteFlights"; deleteFlights: RogerFlightFilter }
  | { kind: "widgets"; widgets: WidgetPlacement[] }
  | { kind: "export"; exportFormat: RogerExportFormat; exportScope: RogerExportScope };

const ENUMS: Record<string, readonly string[]> = {
  locale: ["en", "fr", "es", "de"],
  timeDisplay: ["hhmm", "decimal"],
  defaultFunction: ["PIC", "SIC", "PICUS", "DUAL", "FI", "FE"],
  defaultIfr: ["never", "always", "ask"],
  defaultPilotFlying: ["always", "never", "alternate"],
};

/** Only allowed changes with allowed values; nothing on regulatory rules, the account or the logbook itself. */
export function cleanProposal(raw: unknown): RogerProposal | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  if (r.kind === "settings" && r.settings && typeof r.settings === "object") {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(r.settings as Record<string, unknown>)) {
      if (typeof v !== "string") continue;
      if (ENUMS[k]?.includes(v)) out[k] = v;
      else if (k === "homeBaseIcao" && /^[A-Z0-9]{4}$/.test(v.trim().toUpperCase())) out[k] = v.trim().toUpperCase();
    }
    return Object.keys(out).length ? { kind: "settings", settings: out as never } : undefined;
  }
  if (r.kind === "deleteFlights" && r.deleteFlights && typeof r.deleteFlights === "object") {
    const a = r.deleteFlights as Record<string, unknown>;
    const f: RogerFlightFilter = {};
    const d = day(a.from);
    if (d) f.from = d;
    const t = day(a.to);
    if (t) f.to = t;
    for (const k of ["airport", "aircraftType", "registration", "flightNumber"] as const) {
      const v = up(a[k]);
      if (v && /^[A-Z0-9 -]{2,12}$/.test(v)) f[k] = v;
    }
    if (a.simulatorOnly === true) f.simulatorOnly = true;
    // "all" only on its own: a criterion with it means the pilot named some flights, not every one
    const named = Object.keys(f).length > 0;
    if (a.all === true && !named) f.all = true;
    return named || f.all ? { kind: "deleteFlights", deleteFlights: f } : undefined;
  }
  if (r.kind === "appearance" && r.appearance && typeof r.appearance === "object") {
    const a = r.appearance as Record<string, unknown>;
    const out: RogerAppearance = {};
    if ((ROGER_THEMES as readonly unknown[]).includes(a.theme)) out.theme = a.theme as RogerAppearance["theme"];
    if ((ROGER_ACCENTS as readonly unknown[]).includes(a.accent)) out.accent = a.accent as RogerAppearance["accent"];
    if ((ROGER_BACKDROPS as readonly unknown[]).includes(a.backdrop)) out.backdrop = a.backdrop as RogerAppearance["backdrop"];
    return Object.keys(out).length ? { kind: "appearance", appearance: out } : undefined;
  }
  if (r.kind === "widgets" && Array.isArray(r.widgets)) {
    const ids = new Set(WIDGETS.map((w) => w.id as string));
    const seen = new Set<string>();
    const widgets: WidgetPlacement[] = [];
    for (const w of r.widgets as { id?: unknown; size?: unknown }[]) {
      const id = String(w?.id ?? "");
      if (!ids.has(id) || seen.has(id)) continue;
      seen.add(id);
      const spec = WIDGETS.find((x) => x.id === id)!;
      const size = (w.size === "s" || w.size === "l") && spec.sizes.includes(w.size) ? w.size : spec.sizes[0]!;
      widgets.push({ id: id as WidgetId, size });
    }
    return widgets.length ? { kind: "widgets", widgets } : undefined;
  }
  if (r.kind === "export") {
    // "PDF", "excel", "Easa"…: the model's spelling is forgiven, anything else is no export
    const raw = String(r.exportFormat ?? "pdf").trim();
    const lower = raw.toLowerCase();
    const exportFormat = (ROGER_EXPORT_FORMATS as readonly string[]).find((f) => f.toLowerCase() === lower) ?? (lower === "excel" ? "xlsx" : lower === "uk caa" ? "UK" : undefined);
    if (!exportFormat) return undefined;
    const exportScope = (ROGER_EXPORT_SCOPES as readonly string[]).includes(String(r.exportScope)) ? (r.exportScope as RogerExportScope) : "all";
    return { kind: "export", exportFormat: exportFormat as RogerExportFormat, exportScope };
  }
  return undefined;
}

const NAMES: Record<string, Record<string, string>> = {
  locale: { en: "Language", fr: "Langue", es: "Idioma", de: "Sprache" },
  timeDisplay: { en: "Time display", fr: "Affichage des heures", es: "Formato de horas", de: "Zeitanzeige" },
  defaultFunction: { en: "Default function", fr: "Fonction par défaut", es: "Función por defecto", de: "Standardfunktion" },
  defaultIfr: { en: "IFR by default", fr: "IFR par défaut", es: "IFR por defecto", de: "IFR standardmäßig" },
  defaultPilotFlying: { en: "Pilot flying by default", fr: "Pilote aux commandes par défaut", es: "Piloto a los mandos por defecto", de: "Steuernder Pilot standardmäßig" },
  homeBaseIcao: { en: "Home base", fr: "Base", es: "Base", de: "Heimatbasis" },
  theme: { en: "Theme", fr: "Thème", es: "Tema", de: "Design" },
  accent: { en: "Accent colour", fr: "Couleur d'accent", es: "Color de acento", de: "Akzentfarbe" },
  backdrop: { en: "Background", fr: "Fond", es: "Fondo", de: "Hintergrund" },
  deleteFlights: { en: "Flights to delete", fr: "Vols à supprimer", es: "Vuelos a eliminar", de: "Zu löschende Flüge" },
  deleteSample: { en: "Including", fr: "Dont", es: "Entre ellos", de: "Darunter" },
  deleteLocked: { en: "Locked, kept", fr: "Verrouillés, conservés", es: "Bloqueados, conservados", de: "Gesperrt, behalten" },
  deleteSigned: { en: "Signed among them", fr: "Dont signés", es: "Firmados entre ellos", de: "Davon unterschrieben" },
  exportFormat: { en: "Format", fr: "Format", es: "Formato", de: "Format" },
  exportScope: { en: "Part of the logbook", fr: "Partie du carnet", es: "Parte del libro", de: "Teil des Flugbuchs" },
  widgets: { en: "Overview widgets", fr: "Widgets de la vue d'ensemble", es: "Widgets del resumen", de: "Übersichts-Widgets" },
};
const VALUES: Record<string, Record<string, string>> = {
  en: { en: "English", fr: "French", es: "Spanish", de: "German", hhmm: "H:MM", decimal: "decimal", never: "never", always: "always", ask: "multi-pilot types", alternate: "alternate", dark: "dark", light: "light", system: "like the device", emerald: "emerald", azure: "azure", violet: "violet", gold: "gold", coral: "coral", lagoon: "lagoon", amber: "amber", platinum: "platinum", midnight: "midnight", black: "black", slate: "slate", ruby: "ruby", indigo: "indigo", cobalt: "cobalt", mint: "mint", lime: "lime", rose: "rose", copper: "copper", sand: "sand", navy: "navy", forest: "forest", ocean: "ocean", plum: "plum", mocha: "mocha", pearl: "pearl", paper: "paper", mist: "mist", sky: "sky", blush: "blush" },
  fr: { en: "anglais", fr: "français", es: "espagnol", de: "allemand", hhmm: "H:MM", decimal: "décimal", never: "jamais", always: "toujours", ask: "types multipilotes", alternate: "en alternance", dark: "sombre", light: "clair", system: "comme l'appareil", emerald: "émeraude", azure: "azur", violet: "violet", gold: "or", coral: "corail", lagoon: "lagon", amber: "ambre", platinum: "platine", midnight: "minuit", black: "noir", slate: "ardoise", ruby: "rubis", indigo: "indigo", cobalt: "cobalt", mint: "menthe", lime: "citron vert", rose: "rose", copper: "cuivre", sand: "sable", navy: "marine", forest: "forêt", ocean: "océan", plum: "prune", mocha: "moka", pearl: "perle", paper: "papier", mist: "brume", sky: "ciel", blush: "poudre" },
  es: { en: "inglés", fr: "francés", es: "español", de: "alemán", hhmm: "H:MM", decimal: "decimal", never: "nunca", always: "siempre", ask: "tipos multipiloto", alternate: "alternando", dark: "oscuro", light: "claro", system: "como el dispositivo", emerald: "esmeralda", azure: "azul", violet: "violeta", gold: "oro", coral: "coral", lagoon: "laguna", amber: "ámbar", platinum: "platino", midnight: "medianoche", black: "negro", slate: "pizarra", ruby: "rubí", indigo: "índigo", cobalt: "cobalto", mint: "menta", lime: "lima", rose: "rosa", copper: "cobre", sand: "arena", navy: "marino", forest: "bosque", ocean: "océano", plum: "ciruela", mocha: "moca", pearl: "perla", paper: "papel", mist: "bruma", sky: "cielo", blush: "rubor" },
  de: { en: "Englisch", fr: "Französisch", es: "Spanisch", de: "Deutsch", hhmm: "H:MM", decimal: "dezimal", never: "nie", always: "immer", ask: "Mehrpilotenmuster", alternate: "abwechselnd", dark: "dunkel", light: "hell", system: "wie das Gerät", emerald: "Smaragd", azure: "Azur", violet: "Violett", gold: "Gold", coral: "Koralle", lagoon: "Lagune", amber: "Bernstein", platinum: "Platin", midnight: "Mitternacht", black: "Schwarz", slate: "Schiefer", ruby: "Rubin", indigo: "Indigo", cobalt: "Kobalt", mint: "Minze", lime: "Limette", rose: "Rosa", copper: "Kupfer", sand: "Sand", navy: "Marine", forest: "Wald", ocean: "Ozean", plum: "Pflaume", mocha: "Mokka", pearl: "Perle", paper: "Papier", mist: "Nebel", sky: "Himmel", blush: "Puder" },
};

const pdf = (name: string): Record<string, string> => ({ en: `PDF · ${name}`, fr: `PDF · ${name}`, es: `PDF · ${name}`, de: `PDF · ${name}` });
const EXPORT_FORMAT_NAMES: Record<RogerExportFormat, Record<string, string>> = {
  pdf: { en: "PDF · my authority's layout", fr: "PDF · format de mon autorité", es: "PDF · formato de mi autoridad", de: "PDF · Layout meiner Behörde" },
  EASA: pdf("EASA"),
  UK: pdf("UK CAA"),
  FAA: pdf("FAA"),
  CASA: pdf("CASA"),
  TCCA: pdf("Transport Canada"),
  SACAA: pdf("SACAA"),
  HKCAD: pdf("CAD Hong Kong"),
  csv: { en: "CSV", fr: "CSV", es: "CSV", de: "CSV" },
  xlsx: { en: "Excel", fr: "Excel", es: "Excel", de: "Excel" },
};
const EXPORT_SCOPE_NAMES: Record<RogerExportScope, Record<string, string>> = {
  all: { en: "The whole logbook", fr: "Tout le carnet", es: "Todo el libro", de: "Das ganze Flugbuch" },
  lastPages: { en: "The last 3 pages", fr: "Les 3 dernières pages", es: "Las 3 últimas páginas", de: "Die letzten 3 Seiten" },
  last12Months: { en: "The last 12 months", fr: "Les 12 derniers mois", es: "Los últimos 12 meses", de: "Die letzten 12 Monate" },
};

/** The name of a theme, accent colour or background in the app's language ("Émeraude", "Forêt"…). */
export function lookName(id: string, locale: Locale): string {
  const v = VALUES[locale]?.[id] ?? id;
  return v.charAt(0).toUpperCase() + v.slice(1);
}

/** The before/after lines of a proposal, in the app's language. */
export function describeProposal(p: RogerProposal, pilot: Pilot, locale: Locale, look?: RogerAppearance, flights?: Flight[]): { label: string; before: string; after: string }[] {
  const v = (x: unknown) => (x === undefined || x === null || x === "" ? "—" : (VALUES[locale]?.[String(x)] ?? String(x)));
  if (p.kind === "deleteFlights") {
    const { remove, locked } = flightsToDelete(p.deleteFlights, flights ?? []);
    const signed = remove.filter((f) => f.signatureId).length;
    const sample = remove
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3)
      .map((f) => `${f.date} ${f.isFstd ? "FSTD" : `${f.depIcao}-${f.arrIcao}`}${f.registration ? ` ${f.registration}` : ""}`)
      .join(" · ");
    return [
      { label: NAMES.deleteFlights![locale]!, before: String(remove.length), after: "0" },
      // a plain line (no "after"): which flights, the first few
      ...(sample ? [{ label: NAMES.deleteSample![locale]!, before: sample + (remove.length > 3 ? " …" : ""), after: "" }] : []),
      ...(signed ? [{ label: NAMES.deleteSigned![locale]!, before: String(signed), after: "0" }] : []),
      ...(locked.length ? [{ label: NAMES.deleteLocked![locale]!, before: String(locked.length), after: String(locked.length) }] : []),
    ];
  }
  if (p.kind === "appearance")
    return Object.entries(p.appearance).map(([k, after]) => ({ label: NAMES[k]?.[locale] ?? k, before: v(look?.[k as keyof RogerAppearance]), after: v(after) }));
  if (p.kind === "settings")
    return Object.entries(p.settings).map(([k, after]) => ({ label: NAMES[k]?.[locale] ?? k, before: v((pilot as unknown as Record<string, unknown>)[k]), after: v(after) }));
  if (p.kind === "export") {
    const fmt = EXPORT_FORMAT_NAMES[p.exportFormat]?.[locale] ?? EXPORT_FORMAT_NAMES[p.exportFormat]?.en ?? p.exportFormat;
    const part = EXPORT_SCOPE_NAMES[p.exportScope]![locale] ?? EXPORT_SCOPE_NAMES[p.exportScope]!.en!;
    // plain lines (no "after"): nothing changes, the export screen opens with them chosen
    return [
      { label: NAMES.exportFormat![locale]!, before: fmt, after: "" },
      { label: NAMES.exportScope![locale]!, before: part, after: "" },
    ];
  }
  if (p.kind === "widgets") {
    const list = (ws: WidgetPlacement[]) => ws.map((w) => widgetLabel(w.id, locale)).join(" · ");
    return [{ label: NAMES.widgets![locale] ?? "Widgets", before: list(dashboardWidgets(pilot)), after: list(p.widgets) }];
  }
  return [];
}

/**
 * The flights a delete proposal removes, worked out on the device from its criteria (never from a list the model
 * wrote): every live flight they name, except the locked ones, which stay.
 */
export function flightsToDelete<F extends Flight>(filter: RogerFlightFilter, flights: F[]): { remove: F[]; locked: F[] } {
  const named = filter.all ? flights.filter((f) => !f.deletedAt) : matchFlights(flights, filter);
  return { remove: named.filter((f) => !f.locked), locked: named.filter((f) => f.locked) };
}

/**
 * The look an appearance proposal gives: its accent; its background, which is a dark or a light one and so also
 * switches the app to that mode (unless the proposal names the theme itself).
 */
export function lookFromProposal(a: RogerAppearance, current: Look): Look {
  const next: Look = { ...current };
  if (a.accent) next.accent = a.accent;
  if (a.backdrop) {
    if ((LIGHT_GROUND_IDS as string[]).includes(a.backdrop)) {
      next.light = a.backdrop as LightGround;
      if (current.theme !== "system") next.theme = "light";
    } else {
      next.dark = a.backdrop as DarkGround;
      if (current.theme !== "system") next.theme = "dark";
    }
  }
  if (a.theme) next.theme = a.theme;
  return next;
}

/** The pilot fields a proposal writes (export: none, it opens the export screen). */
export function applyProposal(p: RogerProposal, pilot: Pilot): Partial<Pilot> | null {
  if (p.kind === "settings") return { ...p.settings };
  if (p.kind === "widgets") return { dashboard: dashboardValue(p.widgets, pilot) };
  return null;
}

/** What /api/roger returns. */
export interface RogerReply {
  history: RogerMessage[];
  sig: string;
  /** tools the app must run, then post back */
  toolCalls?: RogerToolCall[];
  answer?: { category: RogerCategory; text: string; sources?: string[]; ideaForTeam?: string; refused?: boolean; flightDraft?: RogerFlightDraft; proposal?: RogerProposal };
  usage?: { used: number; limit: number; paused?: boolean };
  error?: "quota" | "paused" | "plan" | "disabled" | "conversation_full" | "busy" | "upstream" | "bad_request" | "unauthorized" | "not_configured";
}

/** Questions per month: Max only (Basic has no Roger); the trial, which has everything in Max, gets a taste. */
export const ROGER_QUOTA = { premium: 50, trial: 5 } as const;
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
  appearance?: RogerContext["appearance"];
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
    pilot: o.pilot,
    settings: { timeDisplay: o.pilot.timeDisplay, defaultFunction: o.pilot.defaultFunction, homeBase: o.pilot.homeBaseIcao, framework },
    roster: o.rosterEvents
      ?.filter((e) => !e.deletedAt)
      .map((e) => ({ id: e.id, kind: e.kind, startUtc: e.startUtc, endUtc: e.endUtc, depIcao: e.depIcao, arrIcao: e.arrIcao, registration: e.aircraftReg, aircraftType: e.aircraftTypeIcao, flightNumber: e.flightNumber, logged: !!e.flightId })),
    lookupFlights: o.lookupFlights,
    appearance: o.appearance,
    airports: o.airports,
  };
}

/* ---------- Roger's voice ---------- */

const TO: Record<string, string> = { en: "to", fr: "vers", es: "a", de: "nach" };

/**
 * An answer as Roger says it aloud: airports by the name pilots use ("Paris Charles de Gaulle", not "LFPG"),
 * a route as "Paris Orly to Lisbon", "14:05Z" as "14:05 UTC", and the raw METAR / TAF left out (the plain-language
 * reading that follows them is spoken). `name` gives an airport's short name, or undefined when the code is unknown.
 */
export function speakable(text: string, o: { locale: string; name: (icao: string) => string | undefined }): string {
  const say = (icao: string) => {
    const n = o.name(icao);
    return n && n.toUpperCase() !== icao ? n.replace(/\s*[–—]\s*/g, " ") : icao;
  };
  return (
    text
      // raw reports: "METAR LFPG 301030Z …", "TAF LFPG 301100Z …" or "LFPG 301030Z …", to the end of the line
      .replace(/\b(?:(?:METAR|SPECI|TAF)(?:\s+(?:AMD|COR))?\s+)?[A-Z]{4}\s+\d{6}Z\b[^\n]*/g, "")
      // routes
      .replace(/\b([A-Z]{4})\s*(?:-|–|→|->|>)\s*([A-Z]{4})\b/g, (_, a: string, b: string) => `${say(a)} ${TO[o.locale] ?? TO.en} ${say(b)}`)
      // lone codes
      .replace(/\b[A-Z]{4}\b/g, (c) => say(c))
      // UTC times
      .replace(/\b(\d{1,2}:\d{2})\s?Z\b/g, "$1 UTC")
      // markdown and leftovers
      .replace(/[*_#`]/g, "")
      .replace(/\(\s*\)/g, "")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\n{2,}/g, "\n")
      .trim()
  );
}

/**
 * "Hey Roger": the wake phrase and its forms in the app's languages, never "Roger" alone (pilots say it all day on
 * the radio). Returns what followed it (the question, possibly empty), or null when the phrase was not said.
 */
// the recognisers write the greeting and the name in many ways ("Hé Roger", "Eh Rodger", "Hey Rogers", "Ey, Roger"…)
const WAKE = /(?:^|[\s,.!?¡¿])(?:hey|hé|hè|hei|heï|eh|ey|ay|hay|hi|oye|oiga|hallo|hola|salut|ok|okay)[\s,!.]+(?:roger|rodger|rogers|roger's|rogé|rogée|rojer|rogier)\b[\s,!.:?]*(.*)$/i;
export const wakeQuestion = (heard: string): string | null => {
  const m = WAKE.exec(heard);
  return m ? (m[1] ?? "").trim() : null;
};

/* ---------- Roger's voice: which of the device's voices reads the answers ---------- */

export type RogerVoiceTier = "premium" | "enhanced" | "standard";
export type RogerVoiceRate = "slow" | "normal" | "fast";
/** Speech rate multipliers (1 = the system's normal pace, on iOS and in browsers alike). */
export const ROGER_VOICE_RATE: Record<RogerVoiceRate, number> = { slow: 0.85, normal: 1, fast: 1.15 };
/** A voice as the device lists it: iOS AVSpeechSynthesisVoice (identifier, name, language, quality) or a browser's SpeechSynthesisVoice. */
export interface RogerVoice {
  id: string;
  name: string;
  /** BCP 47, "fr-FR" (some platforms write "fr_FR") */
  language: string;
  quality?: string;
  tier: RogerVoiceTier;
}
const TIER_RANK: Record<RogerVoiceTier, number> = { premium: 0, enhanced: 1, standard: 2 };
const langOf = (l: string) => l.replace("_", "-");

/** iOS marks its downloadable voices in the identifier (…voice.premium.fr-FR.Thomas, …voice.enhanced.…); browsers in the name ("Natural", "Neural", "Premium"). */
export function voiceTier(v: { id: string; name: string; quality?: string }): RogerVoiceTier {
  const s = `${v.id} ${v.name}`.toLowerCase();
  if (/premium/.test(s)) return "premium";
  if (/enhanced|natural|neural|améliorée|erweitert|mejorada/.test(s) || v.quality === "Enhanced") return "enhanced";
  return "standard";
}

/**
 * The voices Roger can use in a language, the most natural first. iOS's novelty voices (Bells, Bubbles…) and the
 * Eloquence set (Eddy, Flo, Grandpa…), listed for every language, are left out.
 */
export function rogerVoices(all: { id: string; name: string; language: string; quality?: string }[], locale: Locale): RogerVoice[] {
  const seen = new Set<string>();
  const out: RogerVoice[] = [];
  for (const v of all) {
    if (!v.id || seen.has(v.id)) continue;
    if (!langOf(v.language).toLowerCase().startsWith(locale)) continue;
    if (/speech\.synthesis\.voice|eloquence/i.test(v.id)) continue;
    seen.add(v.id);
    out.push({ ...v, language: langOf(v.language), tier: voiceTier(v) });
  }
  const home = INTL_TAG[locale].toLowerCase();
  return out.sort(
    (a, b) =>
      TIER_RANK[a.tier] - TIER_RANK[b.tier] ||
      Number(b.language.toLowerCase() === home) - Number(a.language.toLowerCase() === home) ||
      a.name.localeCompare(b.name),
  );
}

/** The voice to speak with: the pilot's choice while it is installed, else the most natural one of the language (undefined: the system default). */
export function pickRogerVoice(voices: RogerVoice[], chosen: string | null | undefined): RogerVoice | undefined {
  return (chosen ? voices.find((v) => v.id === chosen) : undefined) ?? voices[0];
}

/** "France", "Canada"… for a voice's language tag, in the app's language (the region code when Intl cannot name it). */
export function voiceRegion(language: string, locale: Locale): string {
  const region = langOf(language).split("-")[1];
  if (!region) return "";
  try {
    return new Intl.DisplayNames([INTL_TAG[locale]], { type: "region" }).of(region.toUpperCase()) ?? region;
  } catch {
    return region.toUpperCase();
  }
}

/**
 * The days without a duty between two days, as ranges: `daysOff`, marked off or on leave on the roster, and
 * `emptyDays`, with nothing on them in a published month (not days off: a standby may be missing).
 */
function freeDaysIn(roster: NonNullable<RogerContext["roster"]>, from: string, to: string) {
  const events = roster.map((e) => ({ ...e, deletedAt: null }));
  const byDay = rosterByDay(events);
  const published = rosterCoverage(events as never);
  const restKinds = new Set(["OFF", "REST", "LEAVE"]);
  const days: { day: string; why: "marked" | "leave" | "no duty" }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const evs = byDay.get(d) ?? [];
    if (evs.length && evs.every((e) => restKinds.has(e.kind))) days.push({ day: d, why: evs.some((e) => e.kind === "LEAVE") ? "leave" : "marked" });
    else if (emptyRosterDay(d, byDay, published)) days.push({ day: d, why: "no duty" });
  }
  const ranges: { from: string; to: string; days: number; why: string }[] = [];
  for (const x of days) {
    const last = ranges[ranges.length - 1];
    if (last && addDays(last.to, 1) === x.day && last.why === x.why) {
      last.to = x.day;
      last.days++;
    } else ranges.push({ from: x.day, to: x.day, days: 1, why: x.why });
  }
  return { daysOff: ranges.filter((r) => r.why !== "no duty"), emptyDays: ranges.filter((r) => r.why === "no duty").map(({ from, to, days }) => ({ from, to, days })) };
}

const STOPWORDS: Record<Locale, string[]> = {
  en: ["the", "and", "you", "your", "is", "are", "of", "to", "in", "on", "with", "for", "flight", "flights", "hours", "it", "this", "that", "have", "was", "at", "from", "day", "days", "off"],
  fr: ["le", "la", "les", "et", "vous", "votre", "vos", "est", "sont", "de", "du", "des", "un", "une", "au", "aux", "avec", "pour", "vol", "vols", "heures", "jours", "jour", "dans", "sur", "pas", "ce", "en", "il", "ai", "avez", "à", "été", "d'", "l'"],
  es: ["el", "los", "las", "y", "usted", "su", "sus", "es", "son", "de", "del", "un", "una", "con", "para", "vuelo", "vuelos", "horas", "días", "día", "en", "no", "ha", "tiene", "está"],
  de: ["der", "die", "das", "und", "sie", "ihr", "ihre", "ist", "sind", "von", "mit", "für", "ein", "eine", "flug", "flüge", "stunden", "tage", "tag", "im", "auf", "nicht", "haben", "zu", "den", "dem"],
};

/**
 * The language a text is written in (for the voice that reads it), from its common words: Roger answers in the
 * language the pilot asked in, which is not always the app's. The app's language when the text says too little.
 */
export function textLocale(text: string, fallback: Locale): Locale {
  const words = text.toLowerCase().replace(/[’']/g, "' ").split(/[^\p{L}']+/u).filter(Boolean);
  const score = (l: Locale) => words.reduce((n, w) => n + (STOPWORDS[l].includes(w) ? 1 : 0), 0);
  let best = fallback;
  let top = score(fallback);
  for (const l of Object.keys(STOPWORDS) as Locale[]) {
    const s = score(l);
    if (s > top + 1) {
      best = l;
      top = s;
    }
  }
  return best;
}
