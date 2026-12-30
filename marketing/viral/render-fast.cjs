// node render-fast.cjs <name> <coverAt> → same as render.cjs with 4 pages in parallel; length from window.DURATION
// node render-fast.cjs <name> - <from> → only the frames from that time on, the others and the cover are kept
const { chromium } = require("playwright");
const fs = require("fs");
const [name, coverAt, from] = [process.argv[2], +process.argv[3], +(process.argv[4] ?? 0)];
(async () => {
  const b = await chromium.launch({ args: ["--allow-file-access-from-files", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), dir = `${__dirname}/frames-${name}`, FPS = 30, N = 4;
  if (!from) { fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); }
  await Promise.all([...Array(N).keys()].map(async (w) => {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    await p.goto(`file://${__dirname}/${name}.html`, { waitUntil: "networkidle" });
    await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
    const n = Math.round(await p.evaluate(() => window.DURATION) * FPS);
    for (let i = Math.round(from * FPS) + w; i < n; i += N) { await p.evaluate((t) => window.setT(t), i / FPS); await p.screenshot({ path: `${dir}/f${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 95 }); }
    if (!w && !from) { await p.evaluate((t) => window.setT(t), coverAt); await p.screenshot({ path: `${dir}/cover.jpg`, type: "jpeg", quality: 92 }); }
  }));
  await b.close();
})();
