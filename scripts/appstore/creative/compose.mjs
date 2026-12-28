// App Store creative assets (iOS 27): the product page header and the search results image, one of each per language.
// Run: node scripts/appstore/creative/compose.mjs [--safe]  →  scripts/appstore/creative/final/<locale>/{header.png,search.jpg}
//  - header 3840 × 1646, what matters inside 1646 × 661 at (1097, 493)
//  - search 3840 × 2560, what matters inside 2168 × 1030 at (836, 765)
// (developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications)
// --safe draws the safe area, to check. No price, no URL, no award in these images (Apple's rules).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const b64 = (p) => readFileSync(p).toString("base64");
const MANROPE = b64(join(root, "node_modules/.pnpm/@fontsource-variable+manrope@5.3.0/node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2"));
const JET = b64(join(root, "apps/web/public/immersive/hero/dusk-poster.webp"));
const SKY = b64(join(here, "sky.jpg"));
const SAFE = process.argv.includes("--safe");

const TEXT = {
  en: ["Your pilot", "logbook"],
  fr: ["Votre carnet", "de vol"],
  de: ["Ihr digitales", "Flugbuch"],
  es: ["Su libro", "de vuelo"],
};
const css = (w, h) => `@font-face{font-family:Manrope;src:url(data:font/woff2;base64,${MANROPE}) format("woff2");font-weight:200 800}
*{margin:0;box-sizing:border-box}body{position:relative;width:${w}px;height:${h}px;overflow:hidden;font-family:Manrope,sans-serif;color:#fff;background:#0b1626}
h1{position:absolute;font-weight:800;letter-spacing:-.025em;text-shadow:0 6px 40px rgba(6,12,24,.55)}em{font-style:normal;color:#22c55e}
.safe{position:absolute;outline:6px dashed #f0f}`;
const doc = (w, h, style, body) => `<!doctype html><meta charset="utf-8"><style>${css(w, h)}${style}</style>${body}`;

const header = ([a, b]) =>
  doc(3840, 1646, `.bg{position:absolute;left:0;top:-318px;width:4150px}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,12,24,.4),rgba(6,12,24,0) 45%,rgba(6,12,24,.5) 66%,rgba(6,12,24,.55))}
h1{left:0;right:0;top:985px;text-align:center;font-size:160px;line-height:1;white-space:nowrap}`,
  `<img class="bg" src="data:image/webp;base64,${JET}"><div class="shade"></div><h1>${a} <em>${b}</em></h1>${SAFE ? '<div class="safe" style="left:1097px;top:493px;width:1646px;height:661px"></div>' : ""}`);

const search = ([a, b], home) =>
  doc(3840, 2560, `.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.shade{position:absolute;inset:0;background:linear-gradient(100deg,rgba(6,12,24,.7) 20%,rgba(6,12,24,.12) 65%,rgba(6,12,24,.2))}
h1{left:850px;top:1000px;font-size:190px;line-height:1.06;white-space:nowrap}
.phone{position:absolute;left:2110px;top:600px;width:920px;padding:22px;border-radius:120px;background:linear-gradient(160deg,#3a465e,#0b1220);box-shadow:0 60px 160px rgba(0,0,0,.65),0 0 0 3px rgba(255,255,255,.16) inset}
.phone img{display:block;width:100%;border-radius:98px}.scr{position:relative}
.isl{position:absolute;left:50%;top:29px;width:262px;height:75px;margin-left:-131px;border-radius:41px;background:#000}.t{position:absolute;left:94px;top:40px;font-size:38px;font-weight:700}`,
  `<img class="bg" src="data:image/jpeg;base64,${SKY}"><div class="shade"></div><h1>${a}<br><em>${b}</em></h1>
<div class="phone"><div class="scr"><img src="data:image/jpeg;base64,${home}"><b class="t">9:41</b><i class="isl"></i></div></div>${SAFE ? '<div class="safe" style="left:836px;top:765px;width:2168px;height:1030px"></div>' : ""}`);

const browser = await chromium.launch();
const tab = await browser.newPage({ deviceScaleFactor: 1 });
for (const [l, words] of Object.entries(TEXT)) {
  const out = join(here, SAFE ? "check" : "final", l);
  mkdirSync(out, { recursive: true });
  for (const [name, w, h, html] of [
    ["header.png", 3840, 1646, header(words)],
    ["search.jpg", 3840, 2560, search(words, b64(join(here, "../shots/raw", l, "home.jpg")))],
  ]) {
    await tab.setViewportSize({ width: w, height: h });
    await tab.setContent(html, { waitUntil: "load" });
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({ path: join(out, name), ...(name.endsWith("jpg") ? { type: "jpeg", quality: 94 } : {}) });
    const box = await tab.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("h1")); const b = r.getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom].map(Math.round); });
    console.log(`${l}/${name}, text`, box.join(" "));
  }
}
await browser.close();
