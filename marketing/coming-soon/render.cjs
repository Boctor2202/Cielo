// node render.cjs → frames/, then ffmpeg -framerate 30 -i frames/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart coming-soon-reel.mp4
const { chromium } = require("playwright");
const fs = require("fs");
const variant = process.argv[2] === "nodate" ? "nodate" : "";
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto("file://" + __dirname + "/reel.html" + (variant ? "#nodate" : ""), { waitUntil: "networkidle" });
  await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
  const dir = __dirname + "/frames" + variant; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  const FPS = 30, N = 21 * FPS;
  for (let i = 0; i < N; i++) { await p.evaluate((t) => window.setT(t), i / FPS); await p.screenshot({ path: `${dir}/f${String(i).padStart(4, "0")}.png` }); }
  await p.evaluate(() => window.setT(19)); await p.screenshot({ path: `${__dirname}/cover${variant}.png` });
  await b.close();
})();
