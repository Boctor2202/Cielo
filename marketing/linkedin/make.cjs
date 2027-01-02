// First post of the Geardown company page: 1080x1350 at 2x. Usage: node make.cjs
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const b64 = (f, t) => `data:${t};base64,${fs.readFileSync(path.join(__dirname, f)).toString("base64")}`;
const T = {
  en: { h: "Every flight.<br>One logbook.", p: "The digital logbook for professional pilots.", n: "iPhone · iPad · Web", a: "dashboard.webp", b: "logbook.webp" },
  fr: { h: "Tous vos vols.<br>Un seul carnet.", p: "Le carnet de vol numérique des pilotes professionnels.", n: "iPhone · iPad · Web", a: "dashboard-fr.webp", b: "logbook-fr.webp" },
};
(async () => {
  const b = await chromium.launch();
  for (const [l, t] of Object.entries(T)) {
    const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 });
    const img = (f) => b64("../../apps/web/public/home/" + f, "image/webp");
    await p.setContent(`<style>
@font-face{font-family:M;src:url(${b64("../viral/img/globe/manrope-latin-wght-normal.woff2", "font/woff2")});font-weight:200 800}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:M;color:#F4F8FC;background:radial-gradient(900px 700px at 85% 100%,#0F4A35 0,transparent 70%),linear-gradient(165deg,#071427,#0A2036 60%,#0B2A38)}
.l{position:absolute;left:80px;top:72px;display:flex;gap:16px;align-items:center;font-size:30px;font-weight:700}
h1{position:absolute;left:80px;top:170px;font-size:104px;line-height:1.04;letter-spacing:-.04em;font-weight:700}
p{position:absolute;left:80px;top:422px;font-size:33px;color:#B9C9D8;font-weight:500}
.ph{position:absolute;width:420px;border-radius:58px;padding:9px;background:#1B2A3B;box-shadow:0 0 0 1.5px #3B4E63,0 50px 90px #0009}.ph img{width:100%;display:block;border-radius:50px}
.f{position:absolute;left:0;right:0;bottom:0;height:230px;padding:0 80px 50px;display:flex;align-items:flex-end;justify-content:space-between;font-size:30px;font-weight:700;background:linear-gradient(transparent,#071a28 50%)}.f b{color:#4ADE80}</style>
<div class=l><svg width=52 viewBox="0 0 40 40"><circle cx=20 cy=20 r=17.3 fill=none stroke=#F4F8FC stroke-width=3 /><g fill=#22C55E><circle cx=20 cy=13.4 r=4.4 /><circle cx=14 cy=23.8 r=4.4 /><circle cx=26 cy=23.8 r=4.4 /></g></svg>Geardown</div>
<h1>${t.h}</h1><p>${t.p}</p>
<div class=ph style="left:560px;top:600px"><img src="${img(t.b)}"></div><div class=ph style="left:100px;top:530px"><img src="${img(t.a)}"></div>
<div class=f><b>geardown.app</b><span>${t.n}</span></div>`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(__dirname, `launch-${l}.png`) });
  }
  await b.close();
})();
