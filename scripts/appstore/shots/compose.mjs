// App Store screenshots: each raw capture of the app, in a phone frame, under a headline, on Geardown's sky.
// Run: node scripts/appstore/shots/compose.mjs  →  scripts/appstore/shots/final/<locale>/<n>.jpg (1290 × 2796, 6.9")
//                                               and  scripts/appstore/shots/final/ipad/<locale>/<n>.jpg (2064 × 2752, 13")
// The iPad takes the same words and its own captures (raw/ipad); "ipad" in shots.json replaces a shot there.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const font = (p) => readFileSync(join(root, "node_modules/.pnpm", p)).toString("base64");
const MANROPE = font("@fontsource-variable+manrope@5.3.0/node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2");
const SKY = readFileSync(join(root, "apps/mobile/assets/backdrop.jpg")).toString("base64");
const SHOTS = JSON.parse(readFileSync(join(here, "shots.json"), "utf8"));
const W = 1290, H = 2796;

/** The iPad's frame and sizes, over the iPhone's. */
const PAD = `body{width:2064px;height:2752px}.top{top:110px;left:130px;right:130px;text-align:center}
h1{margin-top:40px;font-size:128px}p{margin:26px auto 0;font-size:54px;max-width:1700px}
.phone{bottom:-50px;width:1660px;padding:28px;border-radius:84px}.phone img{border-radius:58px}.glow{width:1800px}
.bar{height:80px;font-size:28px}.bar b{left:44px;top:22px}.bar i{display:none}.bar svg{right:40px;top:26px;height:25px}`;
/** A document rather than a screen (the CV): the sheet on its own, without a device around it. */
const sheetCss = (pad) => `.sheet{position:absolute;left:50%;transform:translateX(-50%);${pad ? "top:560px;width:1500px" : "top:790px;width:1180px"};border-radius:26px;box-shadow:0 60px 140px rgba(0,0,0,.6)}`;
const page = (shot, t, pad = false, sheet = false) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Manrope;src:url(data:font/woff2;base64,${MANROPE}) format("woff2");font-weight:200 800}
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;font-family:Manrope,sans-serif;color:#fff;
 background:linear-gradient(180deg,rgba(6,12,24,.94) 0%,rgba(6,12,24,.72) 34%,rgba(6,12,24,.35) 62%,rgba(6,12,24,.85) 100%),url(data:image/jpeg;base64,${SKY}) center/cover}
.top{position:absolute;top:120px;left:90px;right:90px}
.brand{display:inline-flex;align-items:baseline;font-weight:700;letter-spacing:.18em;font-size:46px;line-height:1;color:#fff}
.brand .r{font-weight:400}
.brand svg{position:relative;top:.29em;margin-right:.18em;width:1.3em;height:1.3em;flex-shrink:0}
h1{margin-top:50px;font-size:136px;line-height:1.04;font-weight:800;letter-spacing:-.02em}
h1 em{font-style:normal;color:#22c55e}
p{margin-top:32px;font-size:50px;line-height:1.3;color:rgba(255,255,255,.8);font-weight:500;max-width:1110px}
.phone{position:absolute;left:50%;bottom:-120px;transform:translateX(-50%);width:1010px;padding:22px;border-radius:120px;
 background:linear-gradient(160deg,#2a3346,#0b1220);box-shadow:0 60px 140px rgba(0,0,0,.6),0 0 0 3px rgba(255,255,255,.12) inset}
.phone img{display:block;width:100%;border-radius:98px}
.scr{position:relative}
/* the captures come without the iPhone's status bar: the time, the network, the battery, the island */
.bar{position:absolute;top:0;left:0;right:0;height:140px;color:#fff;font-weight:700;font-size:42px}
.bar b{position:absolute;left:104px;top:42px;font-weight:700}
.bar i{position:absolute;left:50%;top:32px;width:290px;height:82px;margin-left:-145px;border-radius:41px;background:#000}
.bar svg{position:absolute;right:76px;top:50px;height:36px}
.glow{position:absolute;left:50%;bottom:600px;width:1100px;height:700px;transform:translateX(-50%);background:radial-gradient(closest-side,rgba(34,197,94,.28),transparent);filter:blur(20px)}
${pad ? PAD : ""}${sheetCss(pad)}</style></head><body>
<div class="glow"></div>
<div class="top"><div class="brand" aria-label="Geardown"><span>GEAR</span><span class="r">D</span><svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="17.3" stroke="currentColor" stroke-width="3.4"/><circle cx="20" cy="13.4" r="4.6" fill="#22C55E"/><circle cx="14" cy="23.8" r="4.6" fill="#22C55E"/><circle cx="26" cy="23.8" r="4.6" fill="#22C55E"/></svg><span class="r">WN</span></div>
<h1>${pad ? t.title.replace("<br>", " ") : t.title}</h1><p>${t.text}</p></div>
${sheet ? `<img class="sheet" src="data:image/jpeg;base64,${shot}">` : `<div class="phone"><div class="scr"><img src="data:image/jpeg;base64,${shot}"><div class="bar"><b>9:41</b><i></i><svg viewBox="0 0 134 36" fill="#fff"><rect x="0" y="22" width="7" height="12" rx="2"/><rect x="10" y="16" width="7" height="18" rx="2"/><rect x="20" y="9" width="7" height="25" rx="2"/><rect x="30" y="2" width="7" height="32" rx="2"/><path d="M63 34l-6-7a9 9 0 0 1 12 0zM51 21a18 18 0 0 1 24 0l-4 4a12 12 0 0 0-16 0zM45 14a27 27 0 0 1 36 0l-4 4a21 21 0 0 0-28 0z"/><rect x="88" y="5" width="38" height="26" rx="8" fill="none" stroke="#fff" stroke-width="2.5" opacity=".6"/><rect x="92" y="9" width="30" height="18" rx="4.5"/><rect x="128.500" y="13" width="3.500" height="10" rx="1.700" opacity=".6"/></svg></div></div></div>
`}</body></html>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
for (const [i, s] of SHOTS.entries()) {
  for (const locale of ["fr", "en"]) {
    if (!s[locale]) continue; // only the languages the shot is written in
    const file = join(here, "raw", s.file[locale]);
    if (!existsSync(file)) { console.log(`skip ${s.file[locale]}`); continue; }
    const out = join(here, "final", locale);
    mkdirSync(out, { recursive: true });
    await tab.setContent(page(readFileSync(file).toString("base64"), s[locale], false, s.sheet), { waitUntil: "load" });
    await tab.screenshot({ path: join(out, `${i + 1}.jpg`), type: "jpeg", quality: 93 });
    console.log(`${locale}/${i + 1}.jpg`);
  }
}
await tab.setViewportSize({ width: 2064, height: 2752 });
for (const [i, s] of SHOTS.entries())
  for (const locale of ["fr", "en"]) {
    const words = s.ipad?.[locale] ?? s[locale];
    const file = join(here, "raw/ipad", locale, s.ipad?.file ?? s.file[locale].split("/").pop());
    if (!words || !existsSync(file)) { console.log(`skip ipad ${file}`); continue; }
    const out = join(here, "final/ipad", locale);
    mkdirSync(out, { recursive: true });
    await tab.setContent(page(readFileSync(file).toString("base64"), words, true, s.sheet), { waitUntil: "load" });
    await tab.screenshot({ path: join(out, `${i + 1}.jpg`), type: "jpeg", quality: 92 });
    console.log(`ipad/${locale}/${i + 1}.jpg`);
  }
await browser.close();
