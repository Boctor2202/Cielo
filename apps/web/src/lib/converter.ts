/**
 * The public converter: another app's logbook file to Geardown's EASA PDF, entirely in the browser (the file is
 * never uploaded). Same readers, calculations and check as the import, without a database or an account.
 */
import {
  analyseTable, assembleFlight, checkImport, ep5Legs, functionForRole, importFileType, legsToRows, mappingUsable, newOpenings, openingBalanceOf, openingTotals, parseAirFranceEp5, parseCsv, parseLogTenEasa, parseLoggerPdf,
  rowsToFlights, sheetCellText, splitOpeningRows, sumFlights, typeFromText,
  type AircraftType, type DateOrder, type Flight, type ImportCheck, type ImportedRow, type LogbookLeg, type LogTenOpening, type OpeningBalance, type PdfTextItem, type PilotFunction, type TableAnalysis, type Totals,
} from "@cielo/core";
import { AIRCRAFT_TYPES, type AirportIndex } from "@cielo/reference-data";

/** Why a file could not be converted: each has its own message on the page. */
export type ConvertError = "xls" | "unreadable" | "pdf" | "columns" | "photo" | "too_big";
export class ConvertFailure extends Error {
  constructor(public code: ConvertError) {
    super(code);
  }
}

export type Source =
  | { kind: "table"; app?: string; table: TableAnalysis }
  | { kind: "legs"; app: string; legs: LogbookLeg[]; opening: LogTenOpening[]; role?: string; airline?: boolean };

export interface Converted {
  flights: Flight[];
  opening: Totals;
  /** flights and carried totals together: what the last page of the PDF adds up to */
  totals: Totals;
  check: ImportCheck;
  /** flights whose function the file does not say: they get the one chosen on the page */
  noFunction: number;
  first?: string;
  last?: string;
}

const MAX_BYTES = 40_000_000;
const TYPES: AircraftType[] = AIRCRAFT_TYPES.map((t) => ({ ...t, createdAt: "", updatedAt: "" }));

export function sourceFromTable(cells: string[][]): Source {
  const table = analyseTable(cells);
  if (!table.rows.length || !(table.app ? table.mapping.date >= 0 : mappingUsable(table.mapping))) throw new ConvertFailure("columns");
  return { kind: "table", app: table.app, table };
}

export function sourceFromPdf(pages: PdfTextItem[][]): Source {
  const ep5 = parseAirFranceEp5(pages);
  if (ep5) return { kind: "legs", app: "Air France EP4 / EP5", legs: ep5Legs(ep5), opening: [], role: ep5.role, airline: true };
  const logten = parseLogTenEasa(pages);
  if (logten) return { kind: "legs", app: "LogTen", legs: logten.legs, opening: logten.opening };
  const logger = parseLoggerPdf(pages);
  if (logger) return { kind: "legs", app: "Logger", legs: logger.legs, opening: logger.opening };
  throw new ConvertFailure("pdf");
}

/** Reads the file dropped on the page. Nothing leaves the browser. */
export async function readSource(file: File): Promise<Source> {
  if (file.size > MAX_BYTES) throw new ConvertFailure("too_big");
  const kind = importFileType(file.name, file.type);
  if (kind === "xls") throw new ConvertFailure("xls");
  if (kind === "photo") throw new ConvertFailure("photo");
  if (kind === "pdf") {
    const { pdfText } = await import("./pdfPages");
    const pages = await pdfText(new Uint8Array(await file.arrayBuffer()), 1500).catch(() => {
      throw new ConvertFailure("unreadable");
    });
    return sourceFromPdf(pages);
  }
  if (kind === "xlsx") {
    const { readSheet } = await import("read-excel-file/browser");
    const sheet = await readSheet(file).catch(() => {
      throw new ConvertFailure("unreadable");
    });
    return sourceFromTable((sheet as unknown[][]).map((r) => r.map(sheetCellText)));
  }
  return sourceFromTable(parseCsv(await file.text()));
}

/** The function used for the flights whose file does not say it. */
export type DefaultFunction = Extract<PilotFunction, "PIC" | "SIC" | "DUAL">;

function readRows(source: Source, airports: AirportIndex, def: DefaultFunction, order?: DateOrder): ImportedRow[] {
  const airport = (c: string) => airports.get(c.length === 3 ? (airports.iataToIcao(c) ?? c) : c);
  if (source.kind === "legs") return legsToRows(source.legs, (c) => airport(c)?.icao, { function: functionForRole(source.role, def), pilotFlying: false, airline: source.airline });
  const { rows, mapping, dateOrder } = source.table;
  return rowsToFlights(rows, mapping, { dateOrder: order ?? dateOrder, defaultFunction: def, timezoneOf: (c) => airport(c)?.timezone });
}

export function convert(source: Source, airports: AirportIndex, opts: { function: DefaultFunction; dateOrder?: DateOrder }): Converted {
  const all = readRows(source, airports, opts.function, opts.dateOrder);
  // read with another default: the flights that change are those the file says nothing about
  const other = readRows(source, airports, opts.function === "SIC" ? "PIC" : "SIC", opts.dateOrder);
  const silent = new Set(all.filter((r, i) => r.input && !r.input.isFstd && r.input.function !== other[i]?.input?.function).map((r) => r.rowIndex));
  // lines that stand for a previous logbook are totals carried forward, not flights
  const split = splitOpeningRows(all);
  const rows = split.rows;
  const carried = newOpenings([], [...(source.kind === "legs" ? source.opening : []), ...split.opening]);
  const opening = openingTotals(carried.map(openingBalanceOf) as unknown as OpeningBalance[]);

  const typeCache = new Map<string, AircraftType | undefined>();
  const typeOf = (text?: string | null) => {
    if (!text) return undefined;
    if (!typeCache.has(text)) {
      const icao = typeFromText(text, TYPES);
      typeCache.set(text, TYPES.find((t) => t.icao === icao));
    }
    return typeCache.get(text);
  };
  // a line without its type takes the one another line gives for the same registration
  const byReg = new Map<string, AircraftType>();
  for (const { input } of rows) {
    const t = input?.isFstd ? undefined : typeOf(input?.aircraftTypeIcao);
    if (t && input?.registration) byReg.set(input.registration, t);
  }
  const icao = (c: string) => {
    const code = c.trim().toUpperCase();
    return (code.length === 3 && airports.iataToIcao(code)) || code;
  };
  const built = rows
    .filter((r) => r.input && !r.errors.length)
    .map((r) => {
      const input = { ...r.input!, depIcao: icao(r.input!.depIcao), arrIcao: icao(r.input!.arrIcao) };
      const type = typeOf(input.aircraftTypeIcao) ?? (input.registration ? byReg.get(input.registration) : undefined);
      return { rowIndex: r.rowIndex, flight: assembleFlight(input, { airports: (c) => airports.get(c), type, pilotId: "converter", explicit: r.explicit, source: "import" }) };
    });
  const flights = built.map((b) => b.flight).sort((a, b) => (a.outUtc ?? a.date).localeCompare(b.outUtc ?? b.date));
  return {
    flights,
    opening,
    totals: sumFlights(flights, opening),
    check: checkImport(rows, built, [], source.kind === "legs" ? 1 : 2),
    noFunction: built.filter((b) => silent.has(b.rowIndex)).length,
    first: flights[0]?.date,
    last: flights.at(-1)?.date,
  };
}

/** A made-up LogTen-style file, for a visitor who wants to see the result first. */
export const SAMPLE_CSV = `Date,Flight Number,From,To,Out,In,Aircraft Type,Aircraft ID,Total Time,PIC,SIC,PIC Name,Night,IFR,Day Ldg,Night Ldg,Remarks
2026-11-02,SKY452,LFPG,LFMN,07:10,08:45,A320,F-HXYZ,1:35,,1:35,Alex Martin,0:00,1:35,1,0,
2026-11-02,SKY453,LFMN,LFPG,09:40,11:20,A320,F-HXYZ,1:40,,1:40,Alex Martin,0:00,1:40,0,0,
2026-11-05,SKY118,LFPG,LEMD,16:05,18:15,A320,F-HXYA,2:10,,2:10,Sam Keller,0:55,2:10,0,1,
2026-11-06,SKY119,LEMD,LFPG,05:50,07:55,A320,F-HXYA,2:05,,2:05,Sam Keller,0:29,2:05,0,0,
2026-11-09,SKY730,LFPG,EKCH,12:20,14:10,A320,F-HXYB,1:50,,1:50,Alex Martin,0:00,1:50,1,0,
2026-11-09,SKY731,EKCH,LFPG,15:00,16:55,A320,F-HXYB,1:55,,1:55,Alex Martin,0:07,1:55,0,0,
`;
