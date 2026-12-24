import type { LogbookLeg } from "./airFranceEp5";
import type { PdfTextItem } from "./leon";
import { isOpeningLine, type LogTenPdf } from "./logtenPdf";

/**
 * The "Pilot Logbook - EASA FCL.050" PDF of the Logger app: two facing pages per sheet ("1A", "1B"…).
 * The left page holds the date, departure, arrival, aircraft (model, registration), PIC name, total time, the
 * aircraft category (single / multi-engine land / sea, jet, glider, rotorcraft) and takeoffs and landings by day
 * and night; the right page the condition time (IFR, night, actual and simulated instrument), approaches, the
 * function times (PIC, PICUS, SIC, dual, instructor, multi-crew, cross-country), the FSTD session (type, time),
 * PCATD and remarks. A simulator session has only its date on the left page. Every duration is printed as three
 * pieces of text ("00", ":", "36"). Each page ends with "TOTAL THIS PAGE", "TOTAL FROM PREVIOUS PAGES" and
 * "TOTAL TIME", the right page's totals on the same lines as the left page's.
 */
type LeftCol = "date" | "depPlace" | "depTime" | "arrPlace" | "arrTime" | "model" | "reg" | "total" | "seLand" | "meLand" | "seSea" | "meSea" | "jet" | "glider" | "rotor" | "toD" | "toN" | "ldgD" | "ldgN";
type RightCol = "ifr" | "night" | "actual" | "hood" | "apprNo" | "apprType" | "pic" | "picus" | "sic" | "dual" | "instr" | "multi" | "xc" | "fstdType" | "fstdTime" | "pcatd";

const text = (page: PdfTextItem[]) => page.map((i) => i.s).join(" ");
const isLeft = (p: PdfTextItem[]) => { const t = text(p); return /PIC NAME/.test(t) && /AIRCRAFT CATEGORY/.test(t) && /TAKE-OFF/.test(t) && /GLIDER/.test(t); };
const isRight = (p: PdfTextItem[]) => { const t = text(p); return /PILOT FUNCTION TIME/.test(t) && /FSTD SESSION/.test(t) && /PCATD/.test(t); };
export const isLoggerPdf = (pages: PdfTextItem[][]) => pages.some(isLeft) && pages.some(isRight);

const DATE = /^\d{2}\/\d{2}\/\d{2}$/;
const HM = /^(\d{1,5}):(\d{2})$/;
const min = (s?: string) => {
  const m = s ? HM.exec(s.replace(/\s+/g, "")) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};
const int = (s?: string) => (s && /^\d{1,5}$/.test(s.trim()) ? Number(s.trim()) : 0);
const hhmm = (s?: string) => (s && /^\d{4}$/.test(s.trim()) ? `${s.trim().slice(0, 2)}:${s.trim().slice(2)}` : s?.trim() || undefined);

/** header words, left to right, as [column, x] anchors */
function anchors<K extends string>(page: PdfTextItem[], spec: [K, string, number][]): [K, number][] | null {
  const out: [K, number][] = [];
  for (const [k, word, nth] of spec) {
    const hits = page.filter((i) => i.s.trim() === word).sort((a, b) => a.x - b.x);
    const h = hits[nth];
    if (!h) return null;
    out.push([k, h.x]);
  }
  return out;
}
const nearest = <K extends string>(x: number, heads: [K, number][]) => heads.reduce((b, h) => (Math.abs(h[1] - x) < Math.abs(b[1] - x) ? h : b))[0];

function leftHeads(p: PdfTextItem[]) {
  const a = anchors<LeftCol>(p, [
    ["depPlace", "PLACE", 0], ["depTime", "TIME", 0], ["arrPlace", "PLACE", 1], ["arrTime", "TIME", 1], ["model", "MODEL/", 0], ["reg", "REG", 0],
    ["total", "TOTAL", 0], ["seLand", "ENGINE", 0], ["meLand", "ENGINE", 1], ["seSea", "ENGINE", 2], ["meSea", "ENGINE", 3], ["jet", "JET", 0], ["glider", "GLIDER", 0], ["rotor", "ROTOR-", 0],
  ]);
  if (!a) return null;
  // takeoffs and landings: the "D" and "N" letters of the vertical "DAY" / "NIGHT" headings, right of the categories
  const rotor = a.find((h) => h[0] === "rotor")![1];
  const dn = p.filter((i) => (i.s.trim() === "D" || i.s.trim() === "N") && i.x > rotor + 20).sort((x, y) => x.x - y.x);
  if (dn.length < 4) return null;
  a.push(["toD", dn[0]!.x], ["toN", dn[1]!.x], ["ldgD", dn[2]!.x], ["ldgN", dn[3]!.x]);
  return a;
}
function rightHeads(p: PdfTextItem[]) {
  return anchors<RightCol>(p, [
    ["ifr", "IFR", 0], ["night", "NIGHT", 0], ["actual", "INSTRUMENT", 0], ["hood", "INSTRUMENT", 1], ["apprNo", "NO.", 0], ["apprType", "TYPE", 0],
    ["pic", "PIC", 0], ["picus", "PICUS", 0], ["sic", "SIC", 0], ["dual", "DUAL", 0], ["instr", "INSTR", 0], ["multi", "MULTI", 0], ["xc", "CROSS-", 0],
    ["fstdType", "TYPE", 1], ["fstdTime", "TOTAL", 0], ["pcatd", "PCATD", 0],
  ]);
}

/** the pieces of text of one line, gathered by column ("00", ":", "36" → "00:36") */
function cells<K extends string>(items: PdfTextItem[], heads: [K, number][]): Partial<Record<K, string>> {
  const out: Partial<Record<K, string[]>> = {};
  for (const it of [...items].sort((a, b) => a.x - b.x)) (out[nearest(it.x, heads)] ??= []).push(it.s.trim());
  const joined: Partial<Record<K, string>> = {};
  for (const k in out) {
    const parts = out[k]!;
    joined[k] = parts.every((p) => /^[\d:]+$/.test(p)) ? parts.join("") : parts.join(" ");
  }
  return joined;
}

export function parseLoggerPdf(pages: PdfTextItem[][]): LogTenPdf | null {
  if (!isLoggerPdf(pages)) return null;
  const out: LogTenPdf = { legs: [], opening: [], checked: { pages: 0, mismatches: 0 } };
  for (let i = 0; i < pages.length; i++) {
    const left = pages[i]!;
    if (!isLeft(left)) continue;
    const lh = leftHeads(left);
    if (!lh) continue;
    const right = pages[i + 1] && isRight(pages[i + 1]!) ? pages[i + 1]! : null;
    const rh = right ? rightHeads(right) : null;
    const at = (k: LeftCol) => lh.find((h) => h[0] === k)![1];
    const dayFirst = !left.some((it) => /\(mm\/dd\/yy\)/i.test(it.s));
    const dates = left.filter((it) => DATE.test(it.s.trim()) && it.x < at("depPlace") - 15);
    if (!dates.length) continue;
    const rowYs = dates.map((d) => d.y);
    const rowOf = (y: number, tol: number) => {
      const r = rowYs.reduce((b, ry) => (Math.abs(ry - y) < Math.abs(b - y) ? ry : b));
      return Math.abs(r - y) <= tol ? r : undefined;
    };
    const totalsLabel = (k: string) => left.find((it) => it.s.trim() === k);
    const thisPage = totalsLabel("TOTAL THIS PAGE");
    // the PIC name: the words between the registration and the total time
    const isName = (it: PdfTextItem) => /\p{L}/u.test(it.s) && it.x > at("reg") + 20 && it.x < at("total") - 2;
    const sums = { total: 0, pic: 0, dual: 0, sic: 0, night: 0, ifr: 0, multi: 0 };
    for (const d of dates) {
      const line = left.filter((it) => it !== d && rowOf(it.y, 5) === d.y);
      const names = line.filter(isName);
      const lc = cells(line.filter((it) => !names.includes(it)), lh);
      const rLine = right && rh ? right.filter((it) => rowOf(it.y, 8) === d.y && !/certify/i.test(it.s)) : [];
      const remarkX = rh ? rh.find((h) => h[0] === "pcatd")![1] + 25 : Infinity;
      // remarks and the simulator's device are printed on two small lines: top to bottom as the page shows them
      const byY = (a: PdfTextItem, b: PdfTextItem) => Math.abs(a.y - b.y) > 2 ? (rh && right && isFlipped(right) ? b.y - a.y : a.y - b.y) : a.x - b.x;
      const remarks = rLine.filter((it) => it.x >= remarkX).sort(byY).map((it) => it.s.trim()).join(" ");
      const rc = rh ? cells(rLine.filter((it) => it.x < remarkX && nearest(it.x, rh) !== "fstdType"), rh) : {};
      const fstdType = rh ? rLine.filter((it) => it.x < remarkX && nearest(it.x, rh) === "fstdType").sort(byY).map((it) => it.s.trim()).join(" ") : "";
      const [a, b, c] = d.s.trim().split("/").map(Number) as [number, number, number];
      const [dd, mm] = dayFirst ? [a, b] : [b, a];
      const century = c > (new Date().getUTCFullYear() % 100) + 1 ? 1900 : 2000;
      const date = `${century + c}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
      const total = min(lc.total);
      const fstdMin = min(rc.fstdTime);
      if (!total && !fstdMin && !lc.depPlace) continue;
      const multi = min(rc.multi);
      const se = min(lc.seLand) + min(lc.seSea), me = min(lc.meLand) + min(lc.meSea);
      const leg: LogbookLeg = {
        date,
        dep: lc.depPlace ?? "",
        arr: lc.arrPlace ?? "",
        out: hhmm(lc.depTime),
        in: hhmm(lc.arrTime),
        totalMin: total,
        nightMin: min(rc.night),
        ifrMin: min(rc.ifr),
        picMin: min(rc.pic),
        picusMin: min(rc.picus),
        copilotMin: min(rc.sic),
        dualMin: min(rc.dual),
        instructorMin: min(rc.instr),
        multiPilotMin: multi,
        // the category columns are not split single / multi-pilot: single-pilot time is the time of a flight with no multi-crew time
        singleEngineMin: multi ? 0 : se,
        multiEngineMin: multi ? 0 : me,
        xcMin: min(rc.xc),
        takeoffsDay: int(lc.toD),
        takeoffsNight: int(lc.toN),
        landingsDay: int(lc.ldgD),
        landingsNight: int(lc.ldgN),
        registration: lc.reg,
        aircraftType: lc.model,
        picName: names.sort((x, y) => x.x - y.x).map((n) => n.s.trim()).join(" ") || undefined,
        remarks: remarks || undefined,
      };
      leg.function = leg.picMin ? (leg.instructorMin ? "FI" : "PIC") : leg.picusMin ? "PICUS" : leg.copilotMin ? "SIC" : leg.dualMin ? "DUAL" : leg.instructorMin ? "FI" : undefined;
      if (fstdMin && !total) {
        leg.fstdMin = fstdMin;
        leg.fstdType = fstdType || undefined;
      }
      sums.total += total; sums.pic += leg.picMin!; sums.dual += leg.dualMin!; sums.sic += leg.copilotMin!; sums.night += leg.nightMin!; sums.ifr += leg.ifrMin!; sums.multi += multi;
      if (isOpeningLine(leg)) {
        out.opening.push({
          date, label: leg.remarks ?? `${leg.registration ?? leg.aircraftType ?? ""}`.trim(), totalMin: total, singlePilotSeMin: leg.singleEngineMin!, singlePilotMeMin: leg.multiEngineMin!,
          multiPilotMin: multi, picMin: leg.picMin!, copilotMin: leg.copilotMin!, dualMin: leg.dualMin!, instructorMin: leg.instructorMin!, nightMin: leg.nightMin!, ifrMin: leg.ifrMin!,
          landingsDay: leg.landingsDay!, landingsNight: leg.landingsNight!, takeoffsDay: leg.takeoffsDay!, takeoffsNight: leg.takeoffsNight!, fstdMin,
        });
        continue;
      }
      out.legs.push(leg);
    }
    // the reading checked against the page's "TOTAL THIS PAGE" line, on both pages
    if (thisPage) {
      const lt = cells(left.filter((it) => Math.abs(it.y - thisPage.y) <= 3 && it !== thisPage), lh);
      out.checked.pages++;
      if (min(lt.total) !== sums.total) out.checked.mismatches++;
      if (right && rh) {
        const rt = cells(right.filter((it) => Math.abs(it.y - thisPage.y) <= 3), rh);
        out.checked.pages++;
        if (min(rt.pic) !== sums.pic || min(rt.dual) !== sums.dual || min(rt.sic) !== sums.sic || min(rt.night) !== sums.night || min(rt.ifr) !== sums.ifr || min(rt.multi) !== sums.multi) out.checked.mismatches++;
      }
    }
    if (!out.previous) {
      const prev = totalsLabel("TOTAL FROM PREVIOUS PAGES");
      if (prev) {
        const pc = cells(left.filter((it) => Math.abs(it.y - prev.y) <= 3 && it !== prev), lh);
        out.previous = { totalMin: min(pc.total), landingsDay: int(pc.ldgD), landingsNight: int(pc.ldgN) };
      }
    }
  }
  return out.legs.length ? out : null;
}

/** pages whose text comes with y growing upwards (the headings below the lines): reading order is then by y descending */
function isFlipped(page: PdfTextItem[]): boolean {
  const head = page.find((i) => /PILOT FUNCTION TIME|PIC NAME/.test(i.s));
  const tot = page.find((i) => /certify|TOTAL THIS PAGE/.test(i.s));
  return !!head && !!tot && head.y > tot.y;
}
