// The home screen of the "widgets" screenshot: the app's own widget layouts (apps/mobile/src/widgets/*.tsx), drawn in
// HTML with the demo pilot's figures (the ones of the other captures). No real pilot, no other app, no personal photo.
// Run: node scripts/appstore/shots/widgets.mjs  →  raw/<locale>/widgets.jpg (1206 × 2622), then compose.mjs.
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const ts = createRequire(join(root, "packages/core/package.json"))("typescript");
const b64 = (p) => readFileSync(join(root, p)).toString("base64");
const lucideDir = join(root, "node_modules/.pnpm", readdirSync(join(root, "node_modules/.pnpm")).find((d) => d.startsWith("lucide-react@")), "node_modules/lucide-react/dist/esm/icons");

// --- the SwiftUI components and modifiers the widgets use, as plain trees
const MODS = ["font", "foregroundStyle", "lineLimit", "minimumScaleFactor", "containerBackground", "frame", "widgetURL", "monospacedDigit", "padding", "gaugeStyle", "tint"];
const modifiers = Object.fromEntries(MODS.map((m) => [m, (...a) => ({ m, a })]));
const ui = Object.fromEntries(["Text", "VStack", "HStack", "ZStack", "Spacer", "Image", "Gauge", "ProgressView", "RoundedRectangle", "Link"].map((n) => [n, n]));
function widget(name) {
  const src = readFileSync(join(root, `apps/mobile/src/widgets/${name}.tsx`), "utf8");
  const js = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.React, jsxFactory: "h", jsxFragmentFactory: "F", module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = { exports: {} };
  const req = (p) => (p.endsWith("modifiers") ? modifiers : p === "expo-widgets" ? { createWidget: (_, layout) => layout } : ui);
  new Function("module", "exports", "require", "h", "F", js)(mod, mod.exports, req, (t, p, ...c) => ({ t, p: p ?? {}, c: c.flat(9).filter((x) => x !== null && x !== undefined && x !== false) }), "Fragment");
  return mod.exports.default;
}
const ICONS = { airplane: "plane", "airplane.arrival": "plane-landing", "airplane.departure": "plane-takeoff", calendar: "calendar-days", "checkmark.seal": "badge-check", gauge: "gauge", "arrow.right": "arrow-right", "chart.bar.fill": "chart-column" };
function icon(name, size, color) {
  if (!ICONS[name]) throw new Error(`no icon for ${name}`);
  const s = readFileSync(join(lucideDir, `${ICONS[name]}.mjs`), "utf8");
  const nodes = new Function(`return (${s.match(/const __iconData = (\{[\s\S]*?\n\});/)[1]}).node`)();
  const inner = nodes.map(([t, a]) => `<${t} ${Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
  return `<svg width="${size * 1.25}" height="${size * 1.25}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${inner}</svg>`;
}
const ALIGN = { leading: "flex-start", trailing: "flex-end", top: "flex-start", bottom: "flex-end" };
const WEIGHT = { regular: 400, semibold: 600, bold: 700 };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const wide = (n) => typeof n === "object" && (n.t === "Spacer" || n.t === "ProgressView" || (n.t === "HStack" && n.c.some(wide)) || (n.t === "VStack" && n.c.some((x) => x.t !== "Spacer" && wide(x))) || get(n, "frame")?.maxWidth);
const get = (n, m) => n.p?.modifiers?.find((x) => x.m === m)?.a[0];
/** `rel` writes the "in 14 h" text iOS counts down by itself. */
function html(n, rel, parent) {
  if (typeof n !== "object") return esc(n);
  const st = [];
  const f = get(n, "font"), fr = get(n, "frame"), color = get(n, "foregroundStyle"), pad = get(n, "padding");
  if (f) st.push(`font-size:${f.size}px;font-weight:${WEIGHT[f.weight ?? "regular"]}`);
  if (color) st.push(`color:${color}`);
  if (pad?.top) st.push(`padding-top:${pad.top}px`);
  if (fr?.width) st.push(`width:${fr.width}px;flex:none`);
  if (fr?.height) st.push(`height:${fr.height}px;flex:none`);
  if (fr?.maxWidth) st.push(parent === "HStack" ? "flex:1 1 0;min-width:0" : "width:100%");
  if (fr?.maxHeight) st.push("height:100%");
  if (n.t === "Fragment") return n.c.map((x) => html(x, rel, parent)).join("");
  if (n.t === "Spacer") return `<i style="flex:1 1 0;min-${parent === "HStack" ? "width" : "height"}:4px"></i>`;
  if (n.t === "Image") return icon(n.p.systemName, n.p.size ?? 16, n.p.color ?? "#fff");
  if (n.t === "RoundedRectangle") return `<b style="display:block;${fr?.width ? "" : "width:100%;"}background:${color};border-radius:${n.p.cornerRadius}px;${st.join(";")}"></b>`;
  if (n.t === "ProgressView") return `<div style="width:100%;height:4px;flex:none;border-radius:2px;background:rgba(255,255,255,.16)"><div style="width:${n.p.value * 100}%;height:4px;border-radius:2px;background:${get(n, "tint")}"></div></div>`;
  if (n.t === "Text") {
    const lines = get(n, "lineLimit"), min = get(n, "minimumScaleFactor");
    st.push(lines > 1 ? "" : "white-space:nowrap", "line-height:1.2", "font-variant-numeric:tabular-nums");
    return `<span ${min ? `data-min="${min}" data-size="${f.size}"` : ""} style="${st.join(";")}">${n.p.date ? rel : n.c.map((x) => html(x, rel)).join("")}</span>`;
  }
  const row = n.t === "HStack";
  st.push(`display:flex;flex-direction:${row ? "row" : "column"};gap:${n.p.spacing ?? 8}px;align-items:${ALIGN[n.p.alignment] ?? "center"}`);
  if (!row && wide(n) && !fr?.maxWidth) st.push("width:100%");
  if (row && (wide(n) || n.c.some((x) => get(x, "frame")?.maxWidth))) st.push("width:100%");
  return `<div style="${st.join(";")}">${n.c.map((x) => html(x, rel, n.t)).join("")}</div>`;
}

// --- the demo pilot of the other captures, on Sunday 27 December 2026
const DATA = {
  en: {
    rel: "19 hr, 49 min",
    Total: { title: "Total time", total: "1336:49", sub: "709 flights", goal: { ratio: 0.891, label: "1,500 h", left: "163:11 left" } },
    Duty: { title: "Next duty", none: "", duties: [{ label: "LFPO → LFMN", when: "Mon 28 · 05:30 UTC", at: 1 }, { label: "LFPO → LIRF", when: "Tue 29 · 11:15 UTC", at: 2 }] },
    Week: { title: "Next 7 days", days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], sby: "Standby" },
    Ftl: { title: "FTL cumulative", none: "", note: "Indicative", rows: [["Flight calendar year", "226:01 left", 0.749], ["Flight 12 months", "314:10 left", 0.686], ["Flight 28 d", "58:40 left", 0.413]] },
    Deadlines: { title: "Deadlines", none: "", dues: [{ label: "TR A320", when: "in 71 d", level: "ok" }] },
    LastFlight: { title: "Last flight", none: "", flight: { dep: "LEMD", arr: "LFPO", time: "2:05", date: "17 Dec 2026", aircraft: "A320 · F-HGDN", url: "" } },
  },
  fr: {
    rel: "19 h et 49 min",
    Total: { title: "Temps total", total: "1336:49", sub: "709 vols", goal: { ratio: 0.891, label: "1 500 h", left: "encore 163:11" } },
    Duty: { title: "Prochain service", none: "", duties: [{ label: "LFPO → LFMN", when: "lun. 28 · 05:30 UTC", at: 1 }, { label: "LFPO → LIRF", when: "mar. 29 · 11:15 UTC", at: 2 }] },
    Week: { title: "7 prochains jours", days: ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."], sby: "Réserve" },
    Ftl: { title: "Cumuls FTL", none: "", note: "Indicatif", rows: [["Vol année civile", "encore 226:01", 0.749], ["Vol 12 mois", "encore 314:10", 0.686], ["Vol 28 j", "encore 58:40", 0.413]] },
    Deadlines: { title: "Échéances", none: "", dues: [{ label: "TR A320", when: "dans 71 j", level: "ok" }] },
    LastFlight: { title: "Dernier vol", none: "", flight: { dep: "LEMD", arr: "LFPO", time: "2:05", date: "17 déc. 2026", aircraft: "A320 · F-HGDN", url: "" } },
  },
};
const WEEK = [["OFF", "OFF", ""], ["FLIGHT", "LFMN", "05:30 UTC"], ["FLIGHT", "LIRF", "11:15 UTC"], ["OFF", "OFF", ""], ["FLIGHT", "LEMD", "05:00 UTC"], ["OFF", "OFF", ""], ["STANDBY", "", "05:00 UTC"]];
const DATES = ["27", "28", "29", "30", "31", "1", "2"];
/** The home screen: name, size, place. */
const GRID = [["Total", "systemSmall"], ["Duty", "systemSmall"], ["Week", "systemMedium"], ["Ftl", "systemMedium"], ["Deadlines", "systemSmall"], ["LastFlight", "systemSmall"]];
const props = (l, name) => {
  const d = DATA[l][name];
  if (name === "Week") return { title: d.title, none: "", days: WEEK.map(([kind, short, time], i) => ({ name: d.days[i], date: DATES[i], short: short || d.sby, text: "", time, kind })) };
  if (name === "Ftl") return { ...d, rows: d.rows.map(([label, left, ratio]) => ({ label, left, ratio, level: "ok" })) };
  return d;
};
const cell = (l, [name, widgetFamily]) => {
  const tree = widget(name)(props(l, name), { widgetFamily });
  return `<div class="w ${widgetFamily}"><div class="in" style="background:${get(tree, "containerBackground")}">${html(tree, DATA[l].rel)}</div><em>Geardown</em></div>`;
};
const page = (l) => `<!doctype html><meta charset="utf-8"><style>
${[400, 600, 700].map((w) => `@font-face{font-family:Inter;font-weight:${w};src:url(data:font/ttf;base64,${b64(`apps/web/public/fonts/cv/Inter-${w}.ttf`)})}`).join("")}
*{margin:0;box-sizing:border-box}body{width:402px;height:874px;overflow:hidden;font-family:Inter,sans-serif;color:#fff;
background:radial-gradient(120% 60% at 80% 0%,#3b6ea8 0%,transparent 70%),radial-gradient(120% 60% at 10% 100%,#d98a5b 0%,transparent 70%),linear-gradient(180deg,#27507f,#5a6f96 55%,#8d7f92)}
.g{position:absolute;top:74px;left:19px;width:364px;display:grid;grid-template-columns:170px 170px;gap:8px 24px}
.w em{display:block;margin-top:5px;font-size:12px;line-height:16px;font-style:normal;text-align:center}
.in{height:170px;padding:16px;border-radius:24px;overflow:hidden}.systemMedium{grid-column:span 2}</style><div class="g">${GRID.map((g) => cell(l, g)).join("")}</div>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3 });
for (const l of ["en", "fr"]) {
  await tab.setContent(page(l), { waitUntil: "load" });
  await tab.evaluate(async () => {
    await document.fonts.ready;
    // minimumScaleFactor: a text too long for its place shrinks, down to its factor
    for (const e of document.querySelectorAll("[data-min]")) {
      const box = e.parentElement;
      for (let s = 1; s > +e.dataset.min && (box.scrollWidth > box.clientWidth + 0.5 || e.scrollHeight > e.dataset.size * s * 1.3 * 2); s -= 0.02) e.style.fontSize = `${e.dataset.size * s}px`;
    }
  });
  const over = await tab.evaluate(() => [...document.querySelectorAll(".in > div")].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.innerText.slice(0, 60)));
  if (over.length) console.log(`${l}: overflow`, over);
  await tab.screenshot({ path: join(here, "raw", l, "widgets.jpg"), type: "jpeg", quality: 95 });
  console.log(`${l}/widgets.jpg`);
}
await browser.close();
