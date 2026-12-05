import type { LogbookLeg } from "./airFranceEp5";
import type { PdfTextItem } from "./leon";

/**
 * LogTen's "EASA-FCL Compliant" PDF logbook: the AMC1 FCL.050 layout on two facing pages, the left one with columns
 * 1-8 (date, departure, arrival, aircraft, single-pilot SE / ME, multi-pilot, total time, PIC name, takeoffs and
 * landings by day and night) and the right one with columns 9-12 (night, IFR, P1, P1 u/s, co-pilot, dual,
 * instructor, FSTD session, remarks). A flight's two halves sit on the same line of the two pages. Each page ends
 * with "TOTAL THIS PAGE", "TOTAL FROM PREVIOUS PAGES" and "TOTAL TIME", which are not flights.
 */
export interface LogTenPdf {
  legs: LogbookLeg[];
  /** the totals of the first page's "TOTAL FROM PREVIOUS PAGES" line: the logbook before this export, in minutes */
  previous?: { totalMin: number; landingsDay: number; landingsNight: number };
  /**
   * Lines that are not flights but the totals of a previous (paper) logbook, entered in LogTen as a fictitious
   * flight ("FICTIF" aircraft, a remark such as "Entrée fictive"): to be kept as opening totals, with their split
   * by function (PIC, co-pilot, dual, instructor), not as one flight of thousands of hours.
   */
  opening: LogTenOpening[];
  /** sum of the flights read versus the "TOTAL THIS PAGE" lines: the reading checked against the document */
  checked: { pages: number; mismatches: number };
}

export interface LogTenOpening {
  date: string;
  label: string;
  totalMin: number;
  singlePilotSeMin: number;
  singlePilotMeMin: number;
  multiPilotMin: number;
  picMin: number;
  copilotMin: number;
  dualMin: number;
  instructorMin: number;
  nightMin: number;
  ifrMin: number;
  landingsDay: number;
  landingsNight: number;
  takeoffsDay: number;
  takeoffsNight: number;
  fstdMin: number;
}

/**
 * A line standing for a previous logbook. Sure signs: a fictitious aircraft, or a remark that says the entry is
 * fictitious or carries totals. Weaker words ("paper logbook", "carried forward"…) also appear in the remarks of real
 * flights (a deferred defect carried forward, a signature in the paper logbook): they count only on a line that is
 * not a flight between two airports.
 */
const FICTITIOUS_AIRCRAFT = /^(fictif|fictive|fictitious|dummy)$/i;
const SURE_REMARK = /(entr[ée]es?|vols?|lignes?|saisies?) fictifs?\b|(entr[ée]es?|vols?|lignes?|saisies?) fictives?\b|fictitious (entry|entries|flights?|lines?|records?)|dummy (entry|entries|flights?)|report des totaux|totaux ant[ée]rieurs|totals? (brought|carried) forward|previous (experience|totals)/i;
const WEAK_REMARK = /carnet (papier|pr[ée]c[ée]dent)|ancien carnet|previous log ?book|paper log ?book|brought forward|carried forward/i;
export const isOpeningLine = (l: { registration?: string; aircraftType?: string; remarks?: string; dep?: string; arr?: string }) => {
  if (FICTITIOUS_AIRCRAFT.test((l.registration ?? "").trim()) || FICTITIOUS_AIRCRAFT.test((l.aircraftType ?? "").trim()) || SURE_REMARK.test(l.remarks ?? "")) return true;
  const airport = (c?: string) => !!c && c !== "ZZZZ" && c !== "FSTD";
  return WEAK_REMARK.test(l.remarks ?? "") && !(airport(l.dep) && airport(l.arr));
};

const HM = /^(\d{1,5}):(\d{2})$/;
const min = (s?: string) => {
  const m = s ? HM.exec(s.trim()) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};
const int = (s?: string) => (s && /^\d{1,5}$/.test(s.trim()) ? Number(s.trim()) : 0);
const text = (page: PdfTextItem[]) => page.map((i) => i.s).join(" ");
const isLeft = (page: PdfTextItem[]) => /DEPARTURE/.test(text(page)) && /ARRIVAL/.test(text(page)) && /REGISTRATION/.test(text(page));
const isRight = (page: PdfTextItem[]) => /PILOT FUNCTION TIME/.test(text(page)) && /OPERATIONAL/.test(text(page));

export function isLogTenEasa(pages: PdfTextItem[][]): boolean {
  return pages.some(isLeft) && pages.some(isRight) && pages.some((p) => /TOTAL FROM PREVIOUS PAGES/.test(text(p)));
}

/** Column of an item: the header whose left edge is nearest on the left, splitting at midpoints between headers. */
function column<K extends string>(x: number, heads: [K, number][]): K | undefined {
  const sorted = [...heads].sort((a, b) => a[1] - b[1]);
  for (let i = 0; i < sorted.length; i++) {
    const hi = i + 1 < sorted.length ? (sorted[i]![1] + sorted[i + 1]![1]) / 2 : Infinity;
    const lo = i > 0 ? (sorted[i - 1]![1] + sorted[i]![1]) / 2 : -Infinity;
    if (x >= lo && x < hi) return sorted[i]![0];
  }
  return undefined;
}

const find = (page: PdfTextItem[], s: string) => page.filter((i) => i.s.trim() === s);

type LeftCol = "date" | "depPlace" | "depTime" | "arrPlace" | "arrTime" | "model" | "reg" | "se" | "me" | "mp" | "total" | "pic" | "toD" | "toN" | "ldgD" | "ldgN";
type RightCol = "night" | "ifr" | "p1" | "p1us" | "cop" | "dual" | "instr" | "fstdDate" | "fstdType" | "fstdTime";

function leftHeads(page: PdfTextItem[]): [LeftCol, number][] | null {
  const places = find(page, "PLACE").sort((a, b) => a.x - b.x);
  const placeY = places[0]?.y;
  const times = find(page, "TIME").filter((i) => placeY !== undefined && Math.abs(i.y - placeY) <= 3).sort((a, b) => a.x - b.x);
  const date = find(page, "DATE")[0] ?? page.find((i) => /^\((dd|mm)\/(mm|dd)\/yy\)$/.test(i.s.trim()));
  const model = page.find((i) => /^MAKE, MODEL/.test(i.s.trim()));
  const reg = find(page, "REGISTRATION")[0];
  const se = find(page, "SE")[0];
  const me = find(page, "ME")[0];
  const mp = find(page, "MULTI-")[0];
  const total = find(page, "TOTAL")[0];
  const name = find(page, "NAME PIC")[0];
  // the day / night sub-columns of takeoffs and landings are written in vertical letters: "D A Y", "N I G H T"
  const takeoffs = find(page, "TAKEOFFS")[0];
  const letters = (l: string) => find(page, l).filter((i) => takeoffs && i.y < takeoffs.y && i.x > (name?.x ?? 0)).sort((a, b) => a.x - b.x);
  const d = letters("D");
  const n = letters("N");
  if (places.length < 2 || times.length < 2 || !date || !model || !reg || !se || !me || !mp || !total || !name || d.length < 2 || n.length < 2) return null;
  return [
    ["date", date.x], ["depPlace", places[0]!.x], ["depTime", times[0]!.x], ["arrPlace", places[1]!.x], ["arrTime", times[1]!.x],
    ["model", model.x], ["reg", reg.x], ["se", se.x], ["me", me.x], ["mp", mp.x], ["total", total.x], ["pic", name.x],
    ["toD", d[0]!.x], ["toN", n[0]!.x], ["ldgD", d[1]!.x], ["ldgN", n[1]!.x],
  ];
}

function rightHeads(page: PdfTextItem[]): [RightCol, number][] | null {
  const night = find(page, "NIGHT")[0];
  const ifr = find(page, "IFR")[0];
  const p1 = find(page, "P1")[0];
  const p1us = page.find((i) => /^P1\s*u\/s$/i.test(i.s.trim()));
  const cop = find(page, "CO-")[0] ?? find(page, "CO-PILOT")[0];
  const dual = find(page, "DUAL")[0];
  const instr = find(page, "INSTRUCTOR")[0];
  const fDate = find(page, "DATE")[0];
  const fType = find(page, "TYPE")[0];
  const fTime = find(page, "TOTAL TIME")[0];
  if (!night || !ifr || !p1 || !p1us || !cop || !dual || !instr) return null;
  const heads: [RightCol, number][] = [["night", night.x], ["ifr", ifr.x], ["p1", p1.x], ["p1us", p1us.x], ["cop", cop.x], ["dual", dual.x], ["instr", instr.x]];
  if (fDate) heads.push(["fstdDate", fDate.x]);
  if (fType) heads.push(["fstdType", fType.x]);
  if (fTime) heads.push(["fstdTime", fTime.x]);
  return heads;
}

export function parseLogTenEasa(pages: PdfTextItem[][]): LogTenPdf | null {
  if (!isLogTenEasa(pages)) return null;
  const out: LogTenPdf = { legs: [], opening: [], checked: { pages: 0, mismatches: 0 } };
  for (let i = 0; i < pages.length; i++) {
    const left = pages[i]!;
    if (!isLeft(left)) continue;
    const right = pages.slice(i + 1).find(isRight);
    const lh = leftHeads(left);
    if (!lh) continue;
    const rh = right ? rightHeads(right) : null;
    const dayFirst = !left.some((it) => /\(mm\/dd\/yy\)/i.test(it.s));
    const dateX = lh.find((h) => h[0] === "date")![1];
    // the flights: a date at the left of the page; the line's other items lie within 4 points of it
    const isDate = (t: string) => /^\d{2}\/\d{2}\/\d{2}$/.test(t.trim());
    const flightDates = left.filter((it) => isDate(it.s) && Math.abs(it.x - dateX) < 30);
    // the right page's totals lines sit right under the last flight (26-line pages): never part of a flight
    const totalsY = left.find((it) => /^TOTAL THIS PAGE$/.test(it.s.trim()))?.y;
    // the right page is not drawn at exactly the left page's height: its own totals lines (the ones with "---" in
    // the simulator columns) mark the cut there, else halfway between the left page's totals and its last flight
    const nearestRow = totalsY === undefined ? undefined : left.filter((it) => isDate(it.s) && Math.abs(it.x - dateX) < 30).sort((a, b) => Math.abs(a.y - totalsY) - Math.abs(b.y - totalsY))[0]?.y;
    const rowsAbove = totalsY !== undefined && nearestRow !== undefined && nearestRow > totalsY;
    const dashYs = (right ?? []).filter((it) => /^-{3}$/.test(it.s.trim())).map((it) => it.y);
    const cut =
      totalsY === undefined || nearestRow === undefined
        ? undefined
        : dashYs.length
          ? rowsAbove ? Math.max(...dashYs) + 3 : Math.min(...dashYs) - 3
          : (totalsY + nearestRow) / 2;
    const beyondTotals = (y: number) => cut !== undefined && (rowsAbove ? y < cut : y > cut);
    const rightRows = right ? right.filter((it) => /\S/.test(it.s) && !beyondTotals(it.y)) : [];
    // simulator sessions: their line on the left page has no date (only the device, and the takeoffs and landings
    // flown in it); the date is in the simulator columns of the right page, on the same line
    const regX = lh.find((h) => h[0] === "reg")![1];
    const fDateX = rh?.find((h) => h[0] === "fstdDate")?.[1];
    const simDates = fDateX === undefined ? [] : rightRows.filter((it) => isDate(it.s) && Math.abs(it.x - fDateX) < 30);
    const sims = new Map<PdfTextItem, PdfTextItem>();
    for (const it of left) {
      if (Math.abs(it.x - regX) > 30 || !it.s.trim() || /REGISTRATION|TOTAL/i.test(it.s) || flightDates.some((d) => Math.abs(d.y - it.y) <= 4)) continue;
      const sd = simDates.filter((x) => Math.abs(x.y - it.y) <= 8).sort((a, b) => Math.abs(a.y - it.y) - Math.abs(b.y - it.y))[0];
      if (sd && ![...sims.values()].includes(sd)) sims.set(it, sd);
    }
    const dates = left.filter((it) => flightDates.includes(it) || sims.has(it));
    const rowYs = dates.map((d) => d.y);
    let pageMin = 0;
    // every line of the page, flights and opening totals alike, for the check against the page's totals
    const pageLines: { nightMin?: number; ifrMin?: number; picMin?: number }[] = [];
    for (const d of dates) {
      const cells: Partial<Record<LeftCol, string>> = {};
      const put = (c: LeftCol | undefined, v: string) => {
        if (c) cells[c] = cells[c] ? `${cells[c]} ${v}` : v;
      };
      for (const it of left) if (Math.abs(it.y - d.y) <= 4 && it !== d) {
        const c = column(it.x, lh);
        // a long total runs into the PIC name and both come as one piece of text ("2063:55 WARNKE-DHERINES C")
        const glued = /^(\d{1,5}:\d{2})\s+(\D.*)$/.exec(it.s.trim());
        if (glued && (c === "total" || c === "pic")) {
          put("total", glued[1]!);
          put("pic", glued[2]!);
        } else put(c, it.s.trim());
      }
      // a takeoff count runs into the end of a name ("AUBRY-CASTILLON Wilson1"): digits glued to a name of two words
      // or more, on a line whose day-takeoff cell is empty (a name such as "CREW 2" or "AF12" is left alone)
      const count = !cells.toD && cells.pic ? /^(\S.*\s\S*\p{L})(\d{1,2})$/u.exec(cells.pic) : null;
      if (count) {
        cells.pic = count[1]!;
        cells.toD = count[2]!;
      }
      if (sims.has(d)) cells.reg = d.s.trim();
      const rc: Partial<Record<RightCol, string>> = {};
      let remarks: string[] = [];
      if (rh) {
        for (const it of rightRows) {
          const t = it.s.trim();
          // the right page's line is the one nearest this flight's line (the two pages are not drawn at exactly the same height)
          const nearest = rowYs.reduce((best, y) => (Math.abs(y - it.y) < Math.abs(best - it.y) ? y : best), rowYs[0]!);
          if (nearest === d.y && Math.abs(it.y - d.y) <= 8 && (HM.test(t) || /^\d{2}\/\d{2}\/\d{2}$/.test(t) || column(it.x, rh) === "fstdType")) {
            const c = column(it.x, rh);
            if (c) rc[c] = t;
          }
        }
        // remarks are printed small at the top of their cell: the nearest line below them
        for (const it of rightRows) {
          const t = it.s.trim();
          if (HM.test(t) || /^[-–]+$/.test(t) || it.x < (rh.find((h) => h[0] === "fstdTime")?.[1] ?? 0) + 30) continue;
          if (/certify|SIGNATURE|REMARKS|ENDORSEMENTS|PAGE|REPORT|_{3,}/i.test(t)) continue;
          const owner = rowYs.filter((y) => y <= it.y + 1).sort((a, b) => b - a)[0];
          if (owner === d.y && it.y - d.y < 16) remarks.push(t);
        }
      }
      const sim = sims.get(d);
      const [a, b, c] = (sim ?? d).s.trim().split("/").map(Number) as [number, number, number];
      const [dd, mm] = dayFirst ? [a, b] : [b, a];
      // two-digit years: a year later than next year is in the 1900s (a flight of 1998 is not one of 2098)
      const century = c > (new Date().getUTCFullYear() % 100) + 1 ? 1900 : 2000;
      const date = `${century + c}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
      const total = min(cells.total);
      pageMin += total;
      const fstdMin = min(rc.fstdTime);
      const leg: LogbookLeg = {
        date,
        dep: cells.depPlace ?? "",
        arr: cells.arrPlace ?? "",
        out: cells.depTime,
        in: cells.arrTime,
        totalMin: total,
        nightMin: min(rc.night),
        ifrMin: min(rc.ifr),
        picMin: min(rc.p1),
        picusMin: min(rc.p1us),
        copilotMin: min(rc.cop),
        dualMin: min(rc.dual),
        instructorMin: min(rc.instr),
        multiPilotMin: min(cells.mp),
        singleEngineMin: min(cells.se),
        multiEngineMin: min(cells.me),
        takeoffsDay: int(cells.toD),
        takeoffsNight: int(cells.toN),
        landingsDay: int(cells.ldgD),
        landingsNight: int(cells.ldgN),
        registration: cells.reg,
        aircraftType: cells.model,
        picName: cells.pic,
        remarks: remarks.join(" · ") || undefined,
      };
      leg.function = leg.picMin ? (leg.instructorMin ? "FI" : "PIC") : leg.picusMin ? "PICUS" : leg.copilotMin ? "SIC" : leg.dualMin ? "DUAL" : leg.instructorMin ? "FI" : undefined;
      if (fstdMin && !total) {
        leg.fstdMin = fstdMin;
        leg.fstdType = rc.fstdType;
      }
      pageLines.push(leg);
      if (isOpeningLine(leg)) {
        out.opening.push({
          date,
          label: leg.remarks ?? `${leg.registration ?? leg.aircraftType ?? ""}`.trim(),
          totalMin: total,
          singlePilotSeMin: min(cells.se),
          singlePilotMeMin: min(cells.me),
          multiPilotMin: leg.multiPilotMin ?? 0,
          picMin: leg.picMin ?? 0,
          copilotMin: leg.copilotMin ?? 0,
          dualMin: leg.dualMin ?? 0,
          instructorMin: leg.instructorMin ?? 0,
          nightMin: leg.nightMin ?? 0,
          ifrMin: leg.ifrMin ?? 0,
          landingsDay: leg.landingsDay ?? 0,
          landingsNight: leg.landingsNight ?? 0,
          takeoffsDay: leg.takeoffsDay ?? 0,
          takeoffsNight: leg.takeoffsNight ?? 0,
          fstdMin,
        });
        continue;
      }
      out.legs.push(leg);
    }
    // the right page's "TOTAL THIS PAGE" line (the first totals line under the flights): night, IFR and P1 read
    if (rh && right && dates.length) {
      const legs = pageLines;
      const lowest = Math.min(...rowYs);
      const totalsYs = [...new Set(right.filter((it) => HM.test(it.s.trim()) && it.y < lowest - 8).map((it) => it.y))].sort((a, b) => b - a);
      // its "---" cells mark it on pages where it sits close under the last flight (26 lines)
      const y = dashYs.length ? (rowsAbove ? Math.max(...dashYs) : Math.min(...dashYs)) : totalsYs[0];
      if (y !== undefined) {
        const cell = (k: RightCol) => min(right.find((it) => Math.abs(it.y - y) <= 2 && HM.test(it.s.trim()) && column(it.x, rh) === k)?.s);
        const sum = (k: "nightMin" | "ifrMin" | "picMin") => legs.reduce((t, l) => t + (l[k] || 0), 0);
        out.checked.pages++;
        if (cell("night") !== sum("nightMin") || cell("ifr") !== sum("ifrMin") || cell("p1") !== sum("picMin")) out.checked.mismatches++;
      }
    }
    // the page's own total, to check the reading
    const thisPage = left.find((it) => /TOTAL THIS PAGE/.test(it.s));
    if (thisPage) {
      const totalX = lh.find((h) => h[0] === "total")![1];
      const cell = left.filter((it) => Math.abs(it.y - thisPage.y) <= 4 && HM.test(it.s.trim())).find((it) => column(it.x, lh) === "total");
      if (cell) {
        out.checked.pages++;
        if (min(cell.s) !== pageMin) out.checked.mismatches++;
      }
      void totalX;
    }
    if (!out.previous) {
      const prev = left.find((it) => /TOTAL FROM PREVIOUS PAGES/.test(it.s));
      if (prev) {
        const row = left.filter((it) => Math.abs(it.y - prev.y) <= 4 && it !== prev);
        const get = (k: LeftCol) => row.filter((it) => column(it.x, lh) === k).map((it) => it.s.trim());
        // the line may print the four durations as one item: "1397:19 905:25 647:44 2950:28"
        const durations = row.flatMap((it) => it.s.trim().split(/\s+/)).filter((s) => HM.test(s));
        out.previous = { totalMin: min(get("total")[0]) || min(durations[durations.length - 1]), landingsDay: int(get("ldgD")[0]), landingsNight: int(get("ldgN")[0]) };
      }
    }
  }
  return out.legs.length ? out : null;
}

/** An opening line read in a logbook, as the app's opening totals (Logbook › Carry over), dated the day of the line. */
export function openingBalanceOf(o: LogTenOpening) {
  return {
    asOfDate: o.date,
    label: o.label.slice(0, 120) || "Previous logbook",
    aircraftTypeIcao: null,
    totalMin: o.totalMin,
    singlePilotSeMin: o.singlePilotSeMin,
    singlePilotMeMin: o.singlePilotMeMin,
    multiPilotMin: o.multiPilotMin,
    picMin: o.picMin,
    copilotMin: o.copilotMin,
    dualMin: o.dualMin,
    instructorMin: o.instructorMin,
    nightMin: o.nightMin,
    ifrMin: o.ifrMin,
    landingsDay: o.landingsDay,
    landingsNight: o.landingsNight,
    takeoffsDay: o.takeoffsDay,
    takeoffsNight: o.takeoffsNight,
    fstdMin: o.fstdMin,
  };
}

/**
 * Carried totals already in the app from an import made before their takeoffs were kept (the same date and total,
 * no takeoffs): the takeoffs the file gives, to write on them. A row the pilot gave takeoffs to is left alone.
 */
export function openingTakeoffsFill<B extends { asOfDate: string; totalMin: number; takeoffsDay?: number; takeoffsNight?: number; deletedAt?: string | null }>(
  existing: B[],
  found: LogTenOpening[],
): B[] {
  const out: B[] = [];
  for (const o of found) {
    if (!o.takeoffsDay && !o.takeoffsNight) continue;
    const b = existing.find((x) => !x.deletedAt && x.asOfDate === o.date && x.totalMin === o.totalMin && !x.takeoffsDay && !x.takeoffsNight);
    if (b && !out.includes(b)) out.push({ ...b, takeoffsDay: o.takeoffsDay, takeoffsNight: o.takeoffsNight });
  }
  return out;
}

/** Whether these opening totals are already in the app (the same date and total), so a second import adds nothing. */
export const hasOpening = (existing: { asOfDate: string; totalMin: number; deletedAt?: string | null }[], o: LogTenOpening) =>
  existing.some((b) => !b.deletedAt && b.asOfDate === o.date && b.totalMin === o.totalMin);

/** The carried totals an import brings that the app does not have yet, each once (the same date and total is the same line). */
export function newOpenings(existing: { asOfDate: string; totalMin: number; deletedAt?: string | null }[], found: LogTenOpening[]): LogTenOpening[] {
  const out: LogTenOpening[] = [];
  for (const o of found) if (!hasOpening(existing, o) && !out.some((x) => x.date === o.date && x.totalMin === o.totalMin)) out.push(o);
  return out;
}

/** A "flight" longer than this cannot be one: it is the totals of a previous logbook (minutes). */
const OPENING_MIN_TOTAL = 36 * 60;

/**
 * Whatever the format (a table, another app's export, a PDF read by the AI): the lines that stand for a previous
 * logbook (a fictitious aircraft, a remark that says so, or a total no single flight can reach) are taken out of
 * the flights and kept as opening totals, with their split by function.
 */
export function splitOpeningRows<R extends { input?: { date?: string; depIcao?: string; arrIcao?: string; registration?: string; aircraftTypeIcao?: string; aircraftModel?: string; remarks?: string; takeoffsDay?: number; takeoffsNight?: number; landingsDay?: number; landingsNight?: number }; explicit: { total?: number; night?: number; ifr?: number; pic?: number; picus?: number; copilot?: number; dual?: number; instructor?: number; multiPilot?: number } }>(
  rows: R[],
): { rows: R[]; opening: LogTenOpening[] } {
  const keep: R[] = [];
  const opening: LogTenOpening[] = [];
  for (const r of rows) {
    const i = r.input;
    const e = r.explicit;
    const total = e.total ?? 0;
    const fictitious = !!i && isOpeningLine({ registration: i.registration, aircraftType: i.aircraftTypeIcao ?? i.aircraftModel, remarks: i.remarks, dep: i.depIcao, arr: i.arrIcao });
    // a line without a readable date stays a line to correct: carried totals need the day they stand at
    const dated = !!i?.date && /^\d{4}-\d{2}-\d{2}$/.test(i.date);
    if (!i || !dated || (!fictitious && total < OPENING_MIN_TOTAL)) {
      keep.push(r);
      continue;
    }
    const multi = e.multiPilot ?? 0;
    opening.push({
      date: i.date ?? "",
      label: (i.remarks ?? [i.registration, i.aircraftTypeIcao].filter(Boolean).join(" ")) || "Previous logbook",
      totalMin: total,
      singlePilotSeMin: 0,
      singlePilotMeMin: 0,
      multiPilotMin: multi,
      picMin: (e.pic ?? 0) + (e.picus ?? 0),
      copilotMin: e.copilot ?? 0,
      dualMin: e.dual ?? 0,
      instructorMin: e.instructor ?? 0,
      nightMin: e.night ?? 0,
      ifrMin: e.ifr ?? 0,
      landingsDay: i.landingsDay ?? 0,
      landingsNight: i.landingsNight ?? 0,
      takeoffsDay: i.takeoffsDay ?? 0,
      takeoffsNight: i.takeoffsNight ?? 0,
      fstdMin: 0,
    });
  }
  return { rows: keep, opening };
}
