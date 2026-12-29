/**
 * Logbook files exported by other apps, made ready for the column detection of import.ts: the header row is
 * found (title lines skipped), app-specific layouts are flattened and the app is named for the pilot.
 *  - ForeFlight: one CSV with an "Aircraft Table" then a "Flights Table"; the aircraft type comes from the
 *    aircraft table (AircraftID → TypeCode / Model) and is added to each flight as an "Aircraft Type" column.
 *  - LogTen Pro: tab-separated with columns named "flight_from", "flight_totalTime"…: the prefixes are dropped.
 *    Its "Dynamic Export Flights (Tab)" uses the names shown on screen instead ("PIC/P1 Crew", "Dual Rcvd").
 *  - MyFlightbook and others with a single "Route" column ("LFPB LFMN", "LFPB-LFMN"): split into From / To.
 *    MyFlightbook's own export goes further: what the pilot noted as "flight properties" (block times, IFR time,
 *    PICUS, flight number, names…) comes as one column per property, given plain names here.
 *  - Logger: one CSV holding the flights, then the aircraft, pilots, airports and settings on lines of their own (no
 *    flightId), with ~600 columns: the flights are kept and given plain column names; a simulator session's device
 *    goes into the FSTD type and its session time into the FSTD time.
 *  - mccPILOTLOG, CrewLounge, Flylog, Logbook Pro, APDL, Safelog: plain tables, recognised by their column names.
 */

export type LogbookApp = "ForeFlight" | "LogTen" | "Logger" | "mccPILOTLOG" | "CrewLounge" | "MyFlightbook" | "Flylog" | "LogbookPro" | "APDL" | "Safelog";

export interface PreparedTable {
  header: string[];
  rows: string[][];
  /** the app the file was exported from, when recognised */
  app?: LogbookApp;
}

const lc = (s: string) => s.trim().toLowerCase();
const looksLikeHeader = (r: string[]) => {
  const cells = r.map(lc).filter(Boolean);
  if (cells.length < 3) return false;
  const known = ["date", "from", "to", "dep", "arr", "departure", "arrival", "total", "aircraft", "registration", "tail", "pic", "night", "time", "route", "flight"];
  return cells.filter((c) => known.some((k) => c.includes(k))).length >= 3;
};

function detectApp(header: string[], raw: string[][]): LogbookApp | undefined {
  const h = header.map(lc);
  const has = (re: RegExp) => h.some((x) => re.test(x));
  const firstCells = raw.slice(0, 5).map((r) => lc(r[0] ?? ""));
  if (firstCells.some((c) => c.includes("foreflight"))) return "ForeFlight";
  if (has(/^flightid$/) && has(/^entrytype$/) && has(/^aggregatedtime$/)) return "Logger";
  // LogTen names its columns flight_flightDate, flight_from… (Flylog's FLIGHT_NUMBER is not one of them)
  if (has(/^flight_(flightdate|from|to|totaltime)$/) || has(/^aircraft_aircraftid$/)) return "LogTen";
  if (has(/^(pic\/p1|sic\/p2) crew$/)) return "LogTen";
  if (has(/^duration_block$/) || has(/^time_block_start$/)) return "Flylog";
  if (has(/^pilotlog_date$/) || has(/^is_prevexp$/) || has(/crewlounge/)) return "CrewLounge";
  if (has(/^mcc_|pilotlog/)) return "mccPILOTLOG";
  if (has(/^holder's operating capacity$/) || has(/^day t-o$/)) return "Safelog";
  if (has(/^category\/class$/) && has(/^tail number$/)) return "MyFlightbook";
  if (has(/flylog/)) return "Flylog";
  if (has(/^apdl/)) return "APDL";
  if (has(/safelog/)) return "Safelog";
  return undefined;
}

/** Splits a route ("LFPB LFMN", "LFPB-LIML-LFPB", "LFPB → LFMN") into its first and last airport. */
export function splitRoute(route: string): [string, string] | null {
  const codes = route.toUpperCase().match(/\b[A-Z0-9]{3,4}\b/g)?.filter((c) => /[A-Z]/.test(c)) ?? [];
  if (codes.length < 2) return null;
  return [codes[0]!, codes[codes.length - 1]!];
}

export function prepareLogbookTable(raw: string[][]): PreparedTable {
  const rows = raw.filter((r) => r.some((c) => c.trim()));

  // ForeFlight: two sections in one file
  const flightsAt = rows.findIndex((r) => /^flights table/i.test((r[0] ?? "").trim()));
  if (flightsAt >= 0) {
    const aircraftAt = rows.findIndex((r) => /^aircraft table/i.test((r[0] ?? "").trim()));
    const typeOf = new Map<string, string>();
    if (aircraftAt >= 0 && aircraftAt < flightsAt) {
      const ah = (rows[aircraftAt + 1] ?? []).map(lc);
      const id = ah.indexOf("aircraftid");
      const tc = ah.indexOf("typecode");
      const model = ah.indexOf("model");
      for (const r of rows.slice(aircraftAt + 2, flightsAt)) {
        const k = (r[id] ?? "").trim();
        const v = ((tc >= 0 ? r[tc] : "") || (model >= 0 ? r[model] : "") || "").trim();
        if (k && v) typeOf.set(k.toUpperCase(), v);
      }
    }
    const header = [...(rows[flightsAt + 1] ?? [])];
    const idCol = header.map(lc).indexOf("aircraftid");
    const body = rows.slice(flightsAt + 2).map((r) => [...r, idCol >= 0 ? typeOf.get((r[idCol] ?? "").trim().toUpperCase()) ?? "" : ""]);
    header.push("Aircraft Type");
    return withRoute({ header, rows: body, app: "ForeFlight" });
  }

  // other files: the header is the first row that looks like one (title lines before it are skipped)
  const at = Math.max(0, rows.findIndex(looksLikeHeader));
  const header = (rows[at] ?? []).map((c) => c.trim());
  const app = detectApp(header, rows);
  if (app === "LogTen") return withRoute(logtenTable(header, rows.slice(at + 1)));
  if (app === "Logger") return loggerTable(header, rows.slice(at + 1));
  if (app === "MyFlightbook" && header.some((c) => /^total flight time$/i.test(c))) return myFlightbookTable(header, rows.slice(at + 1));
  if (app === "Safelog") return withRoute(sumSplitColumns({ header, rows: rows.slice(at + 1), app }));
  return withRoute({ header, rows: rows.slice(at + 1), app });
}

/** LogTen's own words for its columns, as shown on screen and in its "Dynamic Export" */
const LOGTEN_SHOWN: Record<string, string> = {
  "pic/p1 crew": "PIC name",
  "sic/p2 crew": "SIC name",
  "student": "Student name",
  "observer": "Observer name",
  "p1u/s": "PICUS",
  "dual rcvd": "Dual",
  "dual given": "Instructor",
  // the field names of its full raw export
  "flight_ifr": "IFR time",
  "flight_actualinstrument": "Actual IMC",
};

/** LogTen's raw export: these mark which seat LogTen counts the flight in (1 or empty) or how many seats there are: no function nor time. */
const LOGTEN_CAPACITY = /^(flight|aircraft|aircraftType)_\w+Capacity$/;

/**
 * LogTen's raw export keeps the instructor of a training flight in a column of its own: when no PIC is named, the
 * instructor is the pilot in command.
 */
function logtenTable(header: string[], rows: string[][]): PreparedTable {
  const keep = header.map((_, i) => i).filter((i) => !(LOGTEN_CAPACITY.test(header[i]!) && !/^flight_pilotFlying/i.test(header[i]!)));
  const names = header.map((c) => LOGTEN_SHOWN[lc(c)] ?? c.replace(/^(flight|aircraft|aircraftType|pilot)_/i, ""));
  const pic = header.findIndex((c) => lc(c) === "flight_selectedcrewpic");
  const fi = header.findIndex((c) => lc(c) === "flight_selectedcrewinstructor");
  return {
    header: keep.map((i) => names[i]!),
    rows: rows.map((r) => keep.map((i) => (i === pic && fi >= 0 && !(r[pic] ?? "").trim() ? (r[fi] ?? "") : (r[i] ?? "")))),
    app: "LogTen",
  };
}

const toMin = (v: string) => {
  const m = v.trim().match(/^(\d+):(\d{2})$/) ?? v.trim().match(/^(\d+)[.,](\d+)$/);
  if (!m) return 0;
  return v.includes(":") ? +m[1]! * 60 + +m[2]! : Math.round(parseFloat(`${m[1]}.${m[2]}`) * 60);
};
const hhmm = (n: number) => (n ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}` : "");

/**
 * Safelog (EASA layout) splits each function time by day / night and single / multi-engine ("Night Multi-Engine
 * (ME) Co-Pilot"): the parts are added up into one column per function, plus the night time, and the split
 * columns are dropped so no single part is read as the whole.
 */
function sumSplitColumns(t: PreparedTable): PreparedTable {
  const groups: [string, RegExp][] = [
    ["PIC", /\bin command\b/i],
    ["PICUS", /\bpicus\b/i],
    ["Dual", /\bdual\b/i],
    ["Co-pilot", /\b(co-?pilot|p2)\b/i],
  ];
  const split = (h: string) => /^(day|night)\b.*\b(single|multi)-engine\b/i.test(h);
  const idx = t.header.map((h, i) => (split(h) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return t;
  const keep = t.header.map((_, i) => i).filter((i) => !idx.includes(i));
  const header = [...keep.map((i) => t.header[i]!), ...groups.map(([name]) => name), "Night"];
  const rows = t.rows.map((r) => {
    const sums = groups.map(([, re]) => idx.filter((i) => re.test(t.header[i]!)).reduce((n, i) => n + toMin(r[i] ?? ""), 0));
    const night = idx.filter((i) => /^night\b/i.test(t.header[i]!)).reduce((n, i) => n + toMin(r[i] ?? ""), 0);
    return [...keep.map((i) => r[i] ?? ""), ...sums.map(hhmm), hhmm(night)];
  });
  return { ...t, header, rows };
}

/** Logger's columns, as [plain name read by the column detection, Logger's column(s), first filled wins] */
const LOGGER_COLUMNS: [string, string[]][] = [
  ["Date", ["departureDate"]],
  ["Flight number", ["flightNumber"]],
  ["From", ["departureAirportIcao", "departureAirportIata"]],
  ["To", ["arrivalAirportIcao", "arrivalAirportIata"]],
  ["Block out", ["departureTime"]],
  ["Takeoff time", ["takeOffTime"]],
  ["Landing time", ["landingTime"]],
  ["Block in", ["arrivalTime"]],
  ["Registration", ["aircraftRegistration"]],
  ["Aircraft type", ["aircraftType"]],
  ["PIC name", ["picPilotName"]],
  ["SIC name", ["sicPilotName"]],
  ["Total time", ["totalTime"]],
  ["Night", ["nightTime"]],
  ["IFR", ["ifrTime"]],
  ["Takeoffs day", ["numberOfDayTakeOffs"]],
  ["Takeoffs night", ["numberOfNightTakeOffs"]],
  ["Landings day", ["numberOfDayLandings"]],
  ["Landings night", ["numberOfNightLandings"]],
  ["PIC", ["picTime"]],
  ["PICUS", ["picusTime"]],
  ["SIC", ["sicTime"]],
  ["Dual", ["dualTime"]],
  ["Instructor", ["instructorTime"]],
  ["Multi pilot", ["multiCrewTime"]],
  ["Single engine", ["singleEngineTime"]],
  ["Multi engine", ["multiEngineTime"]],
  ["Cross country", ["crossCountryTime"]],
  ["Remarks", ["remark"]],
  ["Pilot flying", ["pilotFlying"]],
];

function loggerTable(header: string[], rows: string[][]): PreparedTable {
  const h = header.map(lc);
  const col = (name: string) => h.indexOf(name.toLowerCase());
  const id = col("flightId");
  const kind = col("entryType");
  const sim = [col("sessionTotal"), col("simTime")];
  const cols = LOGGER_COLUMNS.map(([, names]) => names.map(col).filter((i) => i >= 0));
  const at = (r: string[], is: number[]) => is.map((i) => (r[i] ?? "").trim()).find(Boolean) ?? "";
  const out = rows
    .filter((r) => id >= 0 && (r[id] ?? "").trim())
    .map((r) => {
      const isSim = /simulator/i.test(r[kind] ?? "");
      const line = cols.map((is) => at(r, is));
      // a simulator session: the device (type "FNPT II (AL250)", registration "FR31/22") and the session time
      const device = isSim ? [line[9], line[8]].filter(Boolean).join(" ") : "";
      return [...line, device, isSim ? at(r, sim) : ""];
    });
  return { header: [...LOGGER_COLUMNS.map(([n]) => n), "FSTD type", "FSTD time"], rows: out, app: "Logger" };
}

const MFB_COLUMNS = ["Date", "Flight number", "From", "To", "Block out", "Takeoff time", "Landing time", "Block in", "Registration", "Aircraft type", "PIC name", "Total time", "Night", "IFR", "Takeoffs day", "Takeoffs night", "Landings day", "Landings night", "PIC", "PICUS", "SIC", "Dual", "Instructor", "Multi pilot", "Cross country", "Remarks", "Pilot flying", "FSTD type", "FSTD time", "SIC name"];

/**
 * MyFlightbook's CSV (column names from its public source, Backup.cs): fixed columns, then one per flight property the
 * pilot uses, dates and times in UTC ("2026-05-01 23:10:00Z").
 *  - "Landings" counts every landing, the "FS" columns only the full-stop ones: day = all − night;
 *  - a local flight often has a single airport as its route;
 *  - hours come in decimals and, for some, in h:mm (exact to the minute): h:mm is preferred;
 *  - PICUS is noted on top of the SIC or PIC time: it is taken off it, so the function times add up to the total;
 *  - without the "IFR Time" property, the time in cloud (IMC) is what the file has.
 */
function myFlightbookTable(header: string[], rows: string[][]): PreparedTable {
  const h = header.map(lc);
  const cell = (r: string[], ...names: string[]) => names.map((n) => (r[h.indexOf(n.toLowerCase())] ?? "").trim()).find(Boolean) ?? "";
  const has = (...names: string[]) => names.some((n) => rows.some((r) => cell(r, n)));
  const count = (v: string) => (/^\d+$/.test(v) ? Number(v) : 0);
  const landings = (r: string[]) => count(cell(r, "Landings"));
  // takeoffs are an optional property: used when noted on most flights with a landing, else left to the landings
  const landed = rows.filter((r) => landings(r) > 0);
  const takeoffs = landed.length > 0 && landed.filter((r) => count(cell(r, "Takeoffs (any)")) > 0).length >= landed.length / 2;
  const noted = has("Pilot Flying Time") || has("Pilot Monitoring Time");
  const out = rows.map((r) => {
    const time = (exact: string, decimal: string) => toMin(cell(r, exact)) || toMin(cell(r, decimal));
    const total = time("Total Flight Time (HH:MM)", "Total Flight Time");
    const sim = total ? "" : cell(r, "Ground Simulator");
    // training devices are aircraft named "SIM…"; an aircraft without a tail number is written "#…"
    const tail = cell(r, "Display Tail", "Tail Number");
    const device = /^sim/i.test(cell(r, "Tail Number"));
    const anonymous = cell(r, "Tail Number").startsWith("#");

    const route = cell(r, "Route").toUpperCase();
    const codes = route.match(/\b[A-Z0-9]{3,4}\b/g)?.filter((c) => /[A-Z]/.test(c)) ?? [];
    const from = cell(r, "From") || (codes[0] ?? "");
    const to = cell(r, "To") || (codes.at(-1) ?? "");
    const remarks = [cell(r, "Comments"), codes.length > 2 ? `Route: ${codes.join(" ")}` : ""].filter(Boolean).join(" · ");

    // block times as noted, else the engine times when they span the logged total
    let blockOut = cell(r, "Block Out Time");
    let blockIn = cell(r, "Block In Time");
    const [start, end] = [cell(r, "Engine Start"), cell(r, "Engine End")];
    if (!blockOut && !blockIn && start && end) {
      const span = (Date.parse(end.replace(" ", "T")) - Date.parse(start.replace(" ", "T"))) / 60_000;
      if (Math.abs(span - total) <= 6) [blockOut, blockIn] = [start, end];
    }
    // the date is the one the pilot chose (local, or of the arrival): the UTC day of the off-block when a day apart
    const written = cell(r, "Date");
    const day = /^\d{4}-\d{2}-\d{2}/.exec(blockOut)?.[0];
    const date = day && Math.abs(Date.parse(day) - Date.parse(written)) <= 86_400_000 ? day : written;

    const picus = toMin(cell(r, "Supervised PIC Time (PICUS)"));
    const within = (n: number) => (picus && n + picus > total ? Math.max(0, total - picus) : n);
    const night = Math.min(landings(r), count(cell(r, "FS Night Landings")) + count(cell(r, "Landings - Touch and Go (Night)")));
    const nightTakeoffs = count(cell(r, "Takeoffs - Night"));

    // the designator, unless the model says more ("A220-300" for the family "A220")
    const model = cell(r, "Model");
    const family = cell(r, "ICAO Model");
    const type = TYPE_CODE.test(family) && !model.toUpperCase().startsWith(`${family.toUpperCase()}-`) ? family : model || family;

    return [
      date,
      cell(r, "Flight Number"),
      sim ? "" : from,
      sim ? "" : to,
      blockOut,
      cell(r, "Flight Start"),
      cell(r, "Flight End"),
      blockIn,
      anonymous ? "" : tail,
      type,
      cell(r, "Name of PIC", "Captain Name"),
      hhmm(total),
      hhmm(toMin(cell(r, "Night"))),
      hhmm(toMin(cell(r, "IFR Time", "IMC"))),
      takeoffs ? String(Math.max(0, count(cell(r, "Takeoffs (any)")) - nightTakeoffs)) : "",
      takeoffs ? String(nightTakeoffs) : "",
      String(landings(r) - night),
      String(night),
      hhmm(within(time("PIC (HH:MM)", "PIC"))),
      hhmm(picus),
      hhmm(within(time("SIC Time (HH:MM)", "SIC"))),
      hhmm(toMin(cell(r, "Dual Received"))),
      hhmm(time("CFI Time (HH:MM)", "CFI")),
      hhmm(toMin(cell(r, "Multi-Pilot Time"))),
      hhmm(toMin(cell(r, "X-Country"))),
      remarks,
      !noted ? "" : cell(r, "Pilot Flying Time") ? "PF" : cell(r, "Pilot Monitoring Time") ? "PM" : "",
      sim ? cell(r, "Simulator/Training Device Identifier") || model || (device ? tail : "") || "FSTD" : "",
      sim ? hhmm(toMin(sim)) : "",
      cell(r, "Name of SIC"),
    ];
  });
  return { header: MFB_COLUMNS, rows: out, app: "MyFlightbook" };
}

/** what an ICAO type designator looks like */
const TYPE_CODE = /^[A-Z][A-Z0-9]{1,3}$/i;

/** A single route column and no From / To columns: add them from the route. */
function withRoute(t: PreparedTable): PreparedTable {
  const h = t.header.map(lc);
  const hasDep = h.some((x) => /^(from|dep|departure|origin|af_dep|depart)/.test(x));
  const hasArr = h.some((x) => /^(to|arr|arrival|destination|af_arr|arrivee)/.test(x));
  const route = h.findIndex((x) => x === "route");
  if (route < 0 || (hasDep && hasArr)) return t;
  return {
    ...t,
    header: [...t.header, "From", "To"],
    rows: t.rows.map((r) => {
      const s = splitRoute(r[route] ?? "");
      return [...r, s?.[0] ?? "", s?.[1] ?? ""];
    }),
  };
}

export const LOGBOOK_APPS: LogbookApp[] = ["LogTen", "ForeFlight", "Logger", "mccPILOTLOG", "CrewLounge", "Flylog", "MyFlightbook", "LogbookPro", "APDL", "Safelog"];
