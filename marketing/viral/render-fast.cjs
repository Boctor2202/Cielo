// node render-fast.cjs <name> <coverAt> → same as render.cjs with 4 pages in parallel; length from window.DURATION
const { chromium } = require("playwright");
const fs = require("fs");
const [name, coverAt] = [process.argv[2], +process.argv[3]];
(async () => {
  const b = await chromium.launch({ args: ["--allow-file-access-from-files", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), dir = `${__dirname}/frames-${name}`, FPS = 30, N = 4;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  await Promise.all([...Array(N).keys()].map(async (w) => {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    await p.goto(`file://${__dirname}/${name}.html`, { waitUntil: "networkidle" });
    await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
    const n = Math.round(await p.evaluate(() => window.DURATION) * FPS);
    for (let i = w; i < n; i += N) { await p.evaluate((t) => window.setT(t), i / FPS); await p.screenshot({ path: `${dir}/f${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 95 }); }
    if (!w) { await p.evaluate((t) => window.setT(t), coverAt); await p.screenshot({ path: `${dir}/cover.jpg`, type: "jpeg", quality: 92 }); }
  }));
  await b.close();
})();
