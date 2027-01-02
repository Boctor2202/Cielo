// First post of the Geardown company page: 1080x1350 at 2x, with the devices of the home page. Usage: node make.cjs
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const web = path.join(__dirname, "../../apps/web");
const b64 = (f, t) => `data:${t};base64,${fs.readFileSync(f).toString("base64")}`;
// the devices come from the site's own style sheet: they follow it
const css = fs.readFileSync(path.join(web, "src/components/marketing/home3/home.css"), "utf8");
const devices = css.split("\n").filter((l) => /^\.h3-(phone|key|island|glass|mac)/.test(l)).join("\n");
const T = {
  en: { h: "Your whole career.<br>One logbook.", p: "The digital logbook for professional pilots.", phone: "dashboard.webp" },
  fr: { h: "Toute votre carrière.<br>Un seul carnet.", p: "Le carnet de vol digital des pilotes professionnels.", phone: "dashboard-fr.webp" },
};
const logo = `<div class=logo>GEAR<span>D</span><svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="17.3" stroke="currentColor" stroke-width="3.4"/><g fill="#22C55E"><circle cx="20" cy="13.4" r="4.6"/><circle cx="14" cy="23.8" r="4.6"/><circle cx="26" cy="23.8" r="4.6"/></g></svg><span>WN</span></div>`;
(async () => {
  const b = await chromium.launch();
  for (const [l, t] of Object.entries(T)) {
    const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 });
    await p.setContent(`<!doctype html><style>
@font-face{font-family:IT;src:url(${b64(path.join(__dirname, "inter-tight-latin-wght-normal.woff2"), "font/woff2")});font-weight:100 900}
@font-face{font-family:M;src:url(${b64(path.join(__dirname, "../viral/img/globe/manrope-latin-wght-normal.woff2"), "font/woff2")});font-weight:200 800}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;overflow:hidden;position:relative;font-family:IT;color:#fff;background:#000;text-align:center}
${devices}
.logo{font-family:M;display:flex;justify-content:center;align-items:baseline;padding-top:74px;font-size:40px;line-height:1;font-weight:700;letter-spacing:.18em}.logo span{font-weight:400}.logo svg{position:relative;top:.29em;margin-right:.18em;width:1.3em;height:1.3em}
h1{margin-top:62px;font-size:108px;line-height:1.05;letter-spacing:-.034em;font-weight:700;padding-bottom:.08em;background:linear-gradient(180deg,#fff 35%,#9a9aa2);-webkit-background-clip:text;color:transparent}
p{margin-top:20px;font-size:36px;color:#a1a1a8}
.glow{position:absolute;left:-10%;right:-10%;top:520px;height:800px;background:radial-gradient(closest-side,rgba(110,140,190,.3),transparent)}
.mac{position:absolute;left:28px;top:626px;width:880px}.ph{position:absolute;right:52px;top:590px;width:292px}
.f{position:absolute;left:0;right:0;bottom:44px;font-size:30px;color:#a1a1a8}.f b{color:#fff;font-weight:700}</style>
<div class=glow></div>${logo}<h1>${t.h}</h1><p>${t.p}</p>
<div class=mac><div class=h3-mac><div class=h3-mac-lid><div class=h3-mac-screen><div class=h3-mac-bar><i></i></div><img src="${b64(path.join(web, `public/screens/${l}/dark/map.png`), "image/png")}"><span class=h3-glass></span></div></div><div class=h3-mac-base><i></i></div></div></div>
<div class=ph><div class=h3-phone><div class=h3-phone-body>${["mute", "up", "down", "power", "camera"].map((k) => `<i class="h3-key h3-key-${k}"></i>`).join("")}<div class=h3-phone-rim><div class=h3-phone-bezel><img src="${b64(path.join(web, "public/home", t.phone), "image/webp")}"><span class=h3-glass></span><span class=h3-island></span></div></div></div></div></div>
<div class=f><b>geardown.app</b> &nbsp;·&nbsp; iPhone, iPad, Web</div>`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(__dirname, `launch-${l}.png`) });
  }
  await b.close();
})();
