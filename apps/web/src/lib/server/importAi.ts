import Anthropic from "@anthropic-ai/sdk";
import { AI_MODEL, anthropic } from "@/lib/server/anthropic";
import { IMPORT_FIELDS, type LogbookLeg, type LogbookPageTotals } from "@cielo/core";
import { ROW_COLUMNS, ROWS_RULES, readRows } from "./importRows";
import { meterAi } from "./usage";

/**
 * Claude reading flights from anything a pilot has: an airline statement (PDF), a paper logbook (photos of the
 * pages), an e-mail or a summary (text). The pilot reviews every flight before it is imported.
 */

// No nullable types: the API compiles at most 16 union-typed parameters. Absent values are "" and -1 instead.
const n = { type: "integer", description: "-1 when absent" };
const s = { type: "string", description: "\"\" when absent" };
const hhmm = { type: "string", pattern: "^(([01]\\d|2[0-3]):[0-5]\\d)?$" };

const LEGS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["source", "documentKind", "pilotRole", "timeBasis", "legs", "pages"],
  properties: {
    documentKind: {
      type: "string",
      enum: ["airline_statement", "paper_logbook", "logbook_export", "flight_report", "other"],
      description:
        "airline_statement: what an airline gives its crew for a period, listing the sectors actually flown with their block times (flight-hour statement, crew logbook printout, 'Flugstundennachweis', 'relevé d'heures', 'carnet de vol' of a company, AIMS / Netline / Sabre / Leon 'flight log' or 'crew logbook' report), whatever the airline. paper_logbook: the pilot's own handwritten pages. logbook_export: a pilot logbook app's printout. flight_report: a single flight's post-flight summary or e-mail.",
    },
    pilotRole: {
      type: "string",
      enum: ["captain", "first_officer", ""],
      description:
        "Airline statement only: the rank of the pilot the statement belongs to, when printed (CPT, CDB, CDT, Captain, Kapitän, Commandante, Comandante → captain; FO, F/O, SFO, OPL, Copilot, Co-pilote, Erster Offizier, Primer oficial → first_officer); \"\" when absent or for any other document",
    },
    pages: {
      type: "array",
      description: "Paper logbook only (else []): one entry per page spread, in order, with the totals printed at its foot, to check the flights read against them",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["flights", "broughtForwardMin", "carriedForwardMin"],
        properties: {
          flights: { type: "integer", description: "Number of legs given for this spread (flights and simulator sessions)" },
          broughtForwardMin: { type: "integer", description: "Sum, in minutes, of the flight-time cells of the line brought forward from the previous page (\"Reports\", \"Total from previous pages\") — only the columns that hold flight time of the pilot (not landings, not simulator, not a column already included in another such as instrument time); 0 when that line is empty on the first page; -1 when there is no such line" },
          carriedForwardMin: { type: "integer", description: "Same sum on the line carried forward at the foot of the spread (\"Totaux à reporter\", \"Total time\"); -1 when absent" },
        },
      },
    },
    source: { type: "string", description: "What the document is, in a few words (e.g. 'Air France EP5 statement', 'EASA paper logbook', 'Ryanair post-flight e-mail')" },
    timeBasis: { type: "string", enum: ["UTC", "local", "unknown"] },
    legs: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["date", "dep", "arr", "out", "off", "on", "in", "totalMin", "nightMin", "ifrMin", "picMin", "copilotMin", "dualMin", "instructorMin", "multiPilotMin", "xcMin", "landingsDay", "landingsNight", "takeoffs", "landings", "pilotFlying", "registration", "aircraftType", "flightNumber", "function", "picName", "remarks", "fstdType", "fstdMin"],
        properties: {
          date: { type: "string", description: "YYYY-MM-DD, day of departure" },
          dep: { type: "string", description: "Departure airport code as written (ICAO or IATA)" },
          arr: { type: "string", description: "Arrival airport code as written (ICAO or IATA)" },
          out: { ...hhmm, description: "Off-block (departure time in a paper logbook); \"\" when absent" },
          off: { ...hhmm, description: "Take-off, when given apart from off-block; \"\" when absent" },
          on: { ...hhmm, description: "Landing, when given apart from on-block; \"\" when absent" },
          in: { ...hhmm, description: "On-block (arrival time in a paper logbook); \"\" when absent" },
          totalMin: { ...n, description: "Total flight / block time in minutes; -1 when absent" },
          nightMin: n,
          ifrMin: n,
          picMin: n,
          copilotMin: n,
          dualMin: n,
          instructorMin: n,
          multiPilotMin: n,
          xcMin: { ...n, description: "Cross-country (navigation) time in minutes when the document has that column; -1 when absent" },
          landingsDay: n,
          landingsNight: n,
          registration: s,
          aircraftType: { ...s, description: "ICAO type designator when you can tell it (A320, C172, DA42…), else as written; \"\" when absent" },
          flightNumber: s,
          function: { type: "string", enum: ["PIC", "PICUS", "SIC", "DUAL", "FI", "FE", ""], description: "From the function-time columns or the role printed on that row; \"\" when unknown" },
          pilotFlying: { type: "string", enum: ["PF", "PM", ""], description: "Whether the pilot was pilot flying or pilot monitoring on that sector, when the document says (a PF / PM column, a mark in a 'PF' column, takeoff and landing columns); \"\" when it does not" },
          takeoffs: { ...n, description: "Takeoffs made by the pilot on that sector, when the document says (T/O, TKOF, DEC, 'Starts' column), not split day / night; -1 when absent" },
          landings: { ...n, description: "Landings made by the pilot on that sector, when the document says (LDG, ATT, 'Landungen' column), not split day / night; -1 when absent. Leave landingsDay / landingsNight at -1 then, unless the document splits them" },
          picName: { ...s, description: "Name of the pilot in command as written ('SELF' when the pilot is PIC); \"\" when absent" },
          remarks: s,
          fstdType: { ...s, description: "Simulator session only: the device type (FNPT II, FFS, FTD…); \"\" for a flight" },
          fstdMin: { ...n, description: "Simulator session only: total time of the session in minutes; -1 for a flight" },
        },
      },
    },
  },
} as const;

const LEGS_SYSTEM = `You extract the flights a pilot logged or flew from what they give you: an airline flight-hour statement, a crew-software export, a post-flight e-mail or summary, or photos of the pages of a paper pilot logbook (often handwritten, EASA FCL.050 / FAA layout across two facing pages).

Rules:
- One leg per flown sector, in the document's order. Skip totals, "brought forward"/"total this page"/"total time" lines, cumulative lines and empty rows. Skip simulator-only lines.
- Times: HH:MM. Convert decimal hours ("14.63" = 14:38, "1.5" = 90 min). Durations in minutes ("1:30" = 90, "1h30" = 90).
- The left and right pages of a spread may come as separate photos, one after the other, or rotated by 90°: read each photo in its natural orientation; rows at the same position on the left and right pages are the same flight or session.
- Paper logbooks: read every column carefully, row by row; a page spread has the date/route/aircraft on the left and the times, landings, function times and remarks on the right — keep each row aligned. A spread may come as two crops of the same photo (left half, then right half, overlapping a little): the rows at the same height in both crops are the same flight, so give one leg per row with the values of both halves. Read the departure and arrival times (off-block / on-block) and the total time of every row; when only one of them is legible, keep the others empty rather than guessing. When the year is not written on a row, take it from the page or the previous rows. Ditto marks (" or 〃) repeat the value above.
- Paper logbook cells: the total time of flight is often split in two cells, hours then minutes ("1 | 25" = 85 min, "00 | 57" = 57 min); clock times are written "14h29", "7h45" or "0745" (= 14:29, 07:45). A row with only a date on the left page is usually a simulator session whose details are on the right page ("Synthetic training devices session": date, type, total time of session): give it as a leg with dep and arr "", fstdType and fstdMin (and the dual / instructor time if written). A row with nothing at all is skipped. Skip the "total this page", "total from previous pages" and "total time" lines and any carry-over note.
- The name in the "Name PIC" column is the pilot in command; when it is someone else (an instructor), the pilot was likely flying dual: use the function-time columns when visible, else leave function "".
- Every flight row needs its departure and arrival airports, its aircraft registration and its aircraft type: read them on every row (they are often in the "Departure place", "Arrival place", "Registration" and "Make, model, variant" columns), and when a cell holds a ditto mark or is left empty under the same aircraft, repeat the value above. European paper logbooks use 4-letter ICAO codes (LFPN, LFOX, EGLL): read each letter carefully, as handwriting confuses N/H, O/D/0, I/1, S/5, P/F.
- Airports as written (ICAO or IATA). Registrations as written, with the national prefix when obvious ("FGKXA" → "F-GKXA", Air France "HZUN" → "F-HZUN").
- French paper logbooks ("carnet de vol", the older DGAC / FFA layout: "Date, Aéronef (Type, Immatriculation), Fonction à bord, Nature du vol", then "Membre d'équipage", "Pilote monomoteur Jour/Nuit — Double / Cdt de bord", "Pilote multimoteurs Jour/Nuit — Double / Cdt de bord / Co-pilote", "Vols aux instruments", "Simulation", "Observations"):
  - The year is often written only in the page title ("ANNÉE 20__", the last digits handwritten) and the rows give "JJ/MM". A title with two years ("2006/2007", "2018-2019") spans a new year: rows before the month goes back (e.g. 20/12 then 03/01) are in the first year, the rows after in the second. A row with its own year ("13/06/18") keeps it.
  - Times are written "0h54", "1h", "1.20", "1:00" (= 54, 60, 80, 60 minutes). Each flight time sits in one column: "Double" is instruction received (dualMin and function "DUAL"), "Cdt de bord" is pilot in command (picMin and function "PIC"), "Co-pilote" is copilotMin (function "SIC"); the "Nuit" columns are night time as well (nightMin); "Vols aux instruments" is ifrMin (already included in the flight time). totalMin is the sum of the flight time of the row. When a row has time in both "Double" and "Cdt de bord", give both.
  - "Fonction à bord" codes: EP (élève pilote) = student pilot, P = pilot, CdB = commandant de bord, P+I or EP/I = with an instructor on board, I = instructor. The time column decides the function, as above; the code alone only when the time column is unclear (EP → DUAL, P or CdB → PIC).
  - "Nature du vol" holds the route and the kind of flight: "LFPN-LFPN", "LFXA → LFLM", "LFXA LFHI LFXA" (departure = first airport, arrival = last), "A/R LFPN/LFOP" (a return trip from the first airport: departure and arrival LFPN), "LFXA 3TDP" or "LFMH autour de St Étienne" (a local flight: the one airport is both the departure and the arrival). Put the rest of the text in remarks ("tours de piste", "mania", "navigation", "survol de la Dombes"). When no airport is written at all ("vol de mania", "tours de piste", "Test PPL"), give dep and arr "" — the pilot fills them in; never guess the airfield.
- Airline statements and crew-software reports, from any airline and in any language (English, French, German, Spanish, Italian, Dutch, Portuguese…):
  - One leg per sector the pilot flew as operating crew. Leave out deadheading / positioning sectors (DH, DHD, MEP, PAX, POS, "mise en place", "Dienstreise") and duties that are not flights (standby, reserve, office, training on ground, rest, leave); keep simulator sessions as simulator legs.
  - Use the actual times (block off / ATD / "off-block" / "Abblock", block on / ATA / "on-block" / "Anblock"), never the scheduled ones (STD / STA, "prévu", "geplant") when both are given; give the scheduled ones only when nothing else is printed, and say so in remarks ("scheduled times").
  - The flight number with its airline code ("LH 1234" → "LH1234", "U2 4711" → "U24711"); a number printed without a code keeps the airline's code when the document names the airline.
  - Block time is totalMin; a separate "flight time" / "airborne" column is not the block time. Night, IFR, PIC / co-pilot columns go to their fields when present.
  - Takeoffs, landings and PF / PM only when the document gives them for that sector; never derive them from the rank.
- Never invent: when a value is absent or unreadable, write "" for text and times, -1 for numbers.`;

/** The short form (importRows.ts): the same facts about the document, its flights as lines. */
const { legs: _long, ...ABOUT } = LEGS_SCHEMA.properties;
const ROWS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["source", "documentKind", "pilotRole", "timeBasis", "columns", "rows", "pages"],
  properties: {
    ...ABOUT,
    columns: { type: "array", description: "The fields given for at least one flight, date first", items: { type: "string", enum: ROW_COLUMNS } },
    rows: { type: "array", description: "One string per flight: its cells in the order of columns, separated by |", items: { type: "string" } },
  },
};

export interface LegsResult {
  source: string;
  documentKind?: string;
  /** an airline statement: the rank of its pilot ("captain", "first_officer"), "" when not printed */
  pilotRole?: string;
  timeBasis: string;
  legs: LogbookLeg[];
  /** paper logbook: the totals printed at the foot of each spread, with the number of legs read on it */
  pages?: LogbookPageTotals[];
  /** what the reading took, for the follow-up of costs (never sent to the pilot) */
  usage?: { format: "rows" | "full"; input: number; output: number; thinking: number | null };
}

type Block = Anthropic.Beta.Messages.BetaContentBlockParam;

export async function extractLegs(content: Block[], today: string, effort: "low" | "medium" | "high" = "medium", format: "rows" | "full" = "full"): Promise<LegsResult> {
  const client = anthropic();
  const schema = format === "rows" ? ROWS_SCHEMA : LEGS_SCHEMA;
  const stream = client.beta.messages.stream({
    model: AI_MODEL,
    max_tokens: 32000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort, format: { type: "json_schema", schema: schema as unknown as Record<string, unknown> } },
    system: format === "rows" ? `${LEGS_SYSTEM}\n\n${ROWS_RULES}` : LEGS_SYSTEM,
    messages: [{ role: "user", content: [...content, { type: "text", text: `Today is ${today}. Extract the flights.` }] }],
  });
  const msg = await stream.finalMessage();
  meterAi("import", msg.usage);
  if (msg.stop_reason === "refusal") throw new ImportAiError("refused");
  if (msg.stop_reason === "max_tokens") throw new ImportAiError("too_long");
  const out = JSON.parse(msg.content.map((c) => (c.type === "text" ? c.text : "")).join("")) as LegsResult & { columns?: string[]; rows?: string[] };
  const { columns, rows, ...about } = out;
  const raw = format === "rows" ? readRows(columns ?? [], rows ?? []) : (out.legs as unknown as Record<string, unknown>[]);
  // "" / -1 → undefined, as the import expects; PF / PM → pilot flying or not
  const legs = raw.map((l) => {
    const leg = Object.fromEntries(Object.entries(l).filter(([, v]) => v !== null && v !== "" && v !== -1)) as Record<string, unknown>;
    if (leg.pilotFlying !== undefined) leg.pilotFlying = leg.pilotFlying === "PF";
    return leg as unknown as LogbookLeg;
  });
  return { ...about, legs, usage: { format, input: msg.usage.input_tokens, output: msg.usage.output_tokens, thinking: msg.usage.output_tokens_details?.thinking_tokens ?? null } };
}

const MAP_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["source", "columns"],
  properties: {
    source: { type: "string", description: "The software or airline the file seems to come from, or 'unknown'" },
    columns: {
      type: "array",
      description: "For each field found in the table, the index (0-based) of the column holding it",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["field", "column"],
        properties: { field: { type: "string", enum: IMPORT_FIELDS }, column: { type: "integer" } },
      },
    },
  },
} as const;

/** Which column of a table holds which field (the table itself is then read in the app, row by row). */
export async function mapTable(header: string[], rows: string[][]): Promise<{ source: string; mapping: Record<string, number> }> {
  const client = anthropic();
  const csv = [header, ...rows.slice(0, 25)].map((r) => r.map((c) => (c ?? "").replace(/[\t\n]/g, " ")).join("\t")).join("\n");
  const msg = await client.beta.messages.create({
    model: AI_MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: MAP_SCHEMA as unknown as Record<string, unknown> } },
    system:
      "You map the columns of a pilot logbook or crew-software export to logbook fields. Fields: date, flightNumber, dep, arr, out (off-block), off (take-off), on (landing), in (on-block), registration, type (aircraft type), function, picName, total, night, ifr, takeoffsDay, takeoffsNight, landingsDay, landingsNight, pic, copilot, dual, instructor, multiPilot, remarks, fstdType, fstdTime, sicName (name of the co-pilot), crew3Name, crew4Name (names of a third and fourth pilot), studentName (name of the student or trainee), actualImc (time in actual instrument conditions, when IFR time has its own column), lifus (time of line flying under supervision, LIFUS). Only map a column you are confident about; leave out the others.",
    messages: [{ role: "user", content: `Tab-separated, first line is the header:\n${csv}` }],
  });
  meterAi("importTable", msg.usage);
  if (msg.stop_reason === "refusal") throw new ImportAiError("refused");
  const out = JSON.parse(msg.content.map((c) => (c.type === "text" ? c.text : "")).join("")) as { source: string; columns: { field: string; column: number }[] };
  const mapping: Record<string, number> = {};
  for (const c of out.columns) if (c.column >= 0 && c.column < header.length && !(c.field in mapping)) mapping[c.field] = c.column;
  return { source: out.source, mapping };
}

export class ImportAiError extends Error {
  constructor(public code: "refused" | "too_long" | "timeout") {
    super(code);
  }
}
