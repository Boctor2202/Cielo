// node render.cjs <name> <seconds> <coverAt> → frames-<name>/ + cover, then ffmpeg (see README.md)
const { chromium } = require("playwright");
const fs = require("fs");
const [name, secs, coverAt] = [process.argv[2], +process.argv[3], +process.argv[4]];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto(`file://${__dirname}/${name}.html`, { waitUntil: "networkidle" });
  await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
  const dir = `${__dirname}/frames-${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  const FPS = 30;
  for (let i = 0; i < secs * FPS; i++) { await p.evaluate((t) => window.setT(t), i / FPS); await p.screenshot({ path: `${dir}/f${String(i).padStart(4, "0")}.png` }); }
  await p.evaluate((t) => window.setT(t), coverAt); await p.screenshot({ path: `${dir}/cover.png` });
  await b.close();
})();
