import type { LogbookLeg, LogTenOpening, PdfTextItem } from "@cielo/core";

/**
 * Geardown's own EASA / UK logbook PDF, read back: the columns stand where the export draws them (their widths are
 * those of packages/export/src/layouts.ts; test/converter.test.ts reads a PDF built by the export, so a change there
 * is seen). Checked against the "TOTAL THIS PAGE" lines.
 */
const COLUMNS = [
  ["date", 5.2], ["dep", 4.2], ["out", 3.8], ["arr", 4.2], ["in", 3.8], ["model", 7.2], ["reg", 5.2], ["se", 3.6], ["me", 3.6], ["multi", 4.2], ["total", 4.4],
  ["name", 6.4], ["toD", 2.4], ["toN", 2.4], ["ldgD", 2.4], ["ldgN", 2.4], ["night", 3.8], ["ifr", 3.8], ["pic", 3.8], ["picus", 3.6], ["sic", 3.8], ["dual", 3.8],
  ["instr", 3.8], ["fstdDate", 4.6], ["fstdType", 4.4], ["fstdTime", 4], ["remarks", 10],
] as const;
type Col = (typeof COLUMNS)[number][0];
const SUMS = ["se", "me", "multi", "total", "toD", "toN", "ldgD", "ldgN", "night", "ifr", "pic", "picus", "sic", "dual", "instr", "fstdTime"] as const;
type Sum = (typeof SUMS)[number];

const LEFT = 18;
const UNIT = (842 - 2 * LEFT) / COLUMNS.reduce((n, c) => n + c[1], 0);
const EDGES = COLUMNS.reduce<number[]>((e, c) => [...e, e[e.length - 1]! + c[1] * UNIT], [LEFT]);
const at = (x: number) => Math.max(0, Math.min(COLUMNS.length - 1, EDGES.findIndex((e) => x < e) - 1));

const NUMBER = /^[\d:/]+$/;
const TIME = /^(\d+):(\d{2})$/;
/** width of a number in the export's font (Helvetica): digits 0.556 em, ":" and "/" 0.278 em */
const numberWidth = (s: string) => [...s].reduce((n, c) => n + (c === ":" || c === "/" ? 0.278 : 0.556), 0) * 6.8;
/** rough width of a text: enough to tell a model alone from a model with the registration glued behind */
const textWidth = (s: string) => [...s].reduce((n, c) => n + (/[ilIjtf.,:;' -]/.test(c) ? 0.28 : /[A-Z]/.test(c) ? 0.68 : /[mw]/.test(c) ? 0.8 : 0.54), 0) * 6.8;
const value = (s?: string) => {
  const m = TIME.exec(s ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : /^\d+$/.test(s ?? "") ? Number(s) : 0;
};

/** One printed line by column. Two neighbouring cells can come as one piece of text ("2:45 SELF", "484:17 1880:53"). */
function cells(items: PdfTextItem[]): Partial<Record<Col, string>> {
  const out: Partial<Record<Col, string>> = {};
  const add = (i: number, s: string) => {
    const k = COLUMNS[Math.min(i, COLUMNS.length - 1)]![0];
    out[k] = out[k] ? `${out[k]} ${s}` : s;
  };
  for (const it of [...items].sort((a, b) => a.x - b.x)) {
    const words = it.s.trim().split(/\s+/);
    const first = words[0]!;
    // numbers are set against the right edge of their column, words against the left one
    let col = NUMBER.test(first) && it.x < EDGES[COLUMNS.length - 1]! ? at(it.x + numberWidth(first)) : at(it.x + 1);
    while (words.length) {
      const k = COLUMNS[col]![0];
      if (k === "remarks" || k === "name") add(col, words.splice(0).join(" "));
      else if (k === "model" || k === "fstdType") {
        const time = k === "fstdType" && words.length > 1 && TIME.test(words[words.length - 1]!) ? words.pop()! : undefined;
        add(col, words.splice(0).join(" "));
        if (time) add(col + 1, time);
      } else add(col, words.shift()!);
      col++;
    }
  }
  if (out.model && !out.reg && /\s/.test(out.model) && textWidth(out.model) > 7.2 * UNIT) {
    const cut = out.model.lastIndexOf(" ");
    out.reg = out.model.slice(cut + 1);
    out.model = out.model.slice(0, cut);
  }
  return out;
}

const isoDate = (s?: string) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(s ?? "");
  if (!m) return undefined;
  const y = Number(m[3]);
  return `${(y > (new Date().getUTCFullYear() % 100) + 1 ? 1900 : 2000) + y}-${m[2]}-${m[1]}`;
};

export interface GeardownPdf {
  legs: LogbookLeg[];
  /** the totals carried before the first page */
  opening: LogTenOpening[];
  checked: { pages: number; mismatches: number };
}

export function parseGeardownPdf(pages: PdfTextItem[][]): GeardownPdf | null {
  const out: GeardownPdf = { legs: [], opening: [], checked: { pages: 0, mismatches: 0 } };
  let carried: Record<Sum, number> | undefined;
  for (const page of pages) {
    if (!page.some((i) => /^PILOT LOGBOOK . (EASA|UK) Part-FCL \(AMC1 FCL\.050\)/.test(i.s))) continue;
    const label = (s: string) => page.find((i) => i.s.trim() === s);
    const thisPage = label("TOTAL THIS PAGE");
    const previous = label("TOTAL FROM PREVIOUS PAGES");
    if (!thisPage || !previous) continue; // the cover page
    const line = (y: number) => cells(page.filter((i) => Math.abs(i.y - y) < 2 && i !== thisPage && i !== previous));
    const totalsOf = (y: number) => {
      const c = line(y);
      return Object.fromEntries(SUMS.map((k) => [k, value(c[k])])) as Record<Sum, number>;
    };
    if (!out.checked.pages) carried = totalsOf(previous.y);
    const sums = Object.fromEntries(SUMS.map((k) => [k, 0])) as Record<Sum, number>;
    const header = Math.min(...page.filter((i) => /^(SESSION|ENDORSEMENTS)$/.test(i.s.trim())).map((i) => i.y));
    const ys = [...new Set(page.filter((i) => i.y < header - 2 && i.y > thisPage.y + 5).map((i) => Math.round(i.y * 10) / 10))].sort((a, b) => b - a);
    for (const y of ys) {
      const c = line(y);
      const date = isoDate(c.date) ?? isoDate(c.fstdDate);
      if (!date) continue;
      const n = Object.fromEntries(SUMS.map((k) => [k, value(c[k])])) as Record<Sum, number>;
      for (const k of SUMS) sums[k] += n[k];
      const mark = /^(PICUS|FE)(?: \/ |$)/.exec(c.remarks ?? "");
      const self = c.name === "SELF";
      const sim = !isoDate(c.date);
      out.legs.push({
        date, dep: c.dep ?? "", arr: c.arr ?? "", out: c.out, in: c.in,
        totalMin: n.total, nightMin: n.night, ifrMin: n.ifr, picMin: n.pic, picusMin: n.picus, copilotMin: n.sic, dualMin: n.dual, instructorMin: n.instr,
        // a line without any of the three says nothing about single or multi-pilot
        ...(n.se || n.me || n.multi ? { multiPilotMin: n.multi, singleEngineMin: n.se, multiEngineMin: n.me } : {}),
        takeoffsDay: n.toD, takeoffsNight: n.toN, landingsDay: n.ldgD, landingsNight: n.ldgN,
        registration: c.reg, aircraftType: c.model, picName: self ? undefined : c.name,
        function: mark?.[1] ?? (self ? "PIC" : n.picus ? "PICUS" : n.sic ? "SIC" : n.dual ? "DUAL" : n.instr ? "FI" : n.pic ? "PIC" : undefined),
        remarks: c.remarks?.slice(mark?.[0].length ?? 0) || undefined,
        ...(sim ? { fstdType: c.fstdType, fstdMin: n.fstdTime } : {}),
      });
    }
    const printed = totalsOf(thisPage.y);
    out.checked.pages++;
    if (SUMS.some((k) => printed[k] !== sums[k])) out.checked.mismatches++;
  }
  if (!out.checked.pages || !out.legs.length) return null;
  if (carried && SUMS.some((k) => carried![k])) {
    out.opening.push({
      date: out.legs[0]!.date, label: "Total from previous pages", totalMin: carried.total, singlePilotSeMin: carried.se, singlePilotMeMin: carried.me, multiPilotMin: carried.multi,
      picMin: carried.pic + carried.picus, copilotMin: carried.sic, dualMin: carried.dual, instructorMin: carried.instr, nightMin: carried.night, ifrMin: carried.ifr,
      landingsDay: carried.ldgD, landingsNight: carried.ldgN, takeoffsDay: carried.toD, takeoffsNight: carried.toN, fstdMin: carried.fstdTime,
    });
  }
  return out;
}
