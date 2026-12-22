// node render-year.cjs <pilot.json> <out.mp4> → one pilot's 2026 reel (1080×1920, 30 fps) and <out>.jpg cover
const { chromium } = require("playwright");
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const [json, out] = process.argv.slice(2);
(async () => {
  const data = Buffer.from(unescape(encodeURIComponent(fs.readFileSync(json, "utf8"))), "binary").toString("base64");
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  // coastlines for the maps (Natural Earth, public domain), shared with the web app's route map
  const land = JSON.parse(fs.readFileSync(path.join(__dirname, "../../apps/web/src/lib/server/land-50m.json"), "utf8")).rings;
  await p.addInitScript((l) => { window.LAND = l; }, land);
  await p.goto(`file://${__dirname}/year-2026.html#${data}`, { waitUntil: "networkidle" });
  await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
  const secs = await p.evaluate(() => window.LENGTH);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "year-"));
  const FPS = 30;
  for (let i = 0; i < Math.round(secs * FPS); i++) { await p.evaluate((t) => window.setT(t), i / FPS); await p.screenshot({ path: `${dir}/f${String(i).padStart(4, "0")}.png` }); }
  // the cover: the hook, with the pilot's name
  await p.evaluate((t) => window.setT(t), 1.6); await p.screenshot({ path: out.replace(/\.mp4$/, ".jpg"), type: "jpeg", quality: 88 });
  await b.close();
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", `${dir}/f%04d.png`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", out]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(out, secs.toFixed(1) + " s");
})();
