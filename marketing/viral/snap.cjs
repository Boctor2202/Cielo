// node snap.cjs <name> t1 t2 ... → contact sheet in scratchpad (quick check)
const { chromium } = require("playwright");
(async () => {
  const [name, ...ts] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(`file://${__dirname}/${name}.html`, { waitUntil: "networkidle" });
  await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
  const shots = [];
  for (const t of ts) { await p.evaluate((t) => window.setT(t), +t); shots.push((await p.screenshot()).toString("base64")); }
  const q = await b.newPage({ viewport: { width: 270 * shots.length, height: 480 } });
  await q.setContent(`<body style="margin:0;display:flex">${shots.map(s => `<img style="width:270px" src="data:image/png;base64,${s}">`).join("")}</body>`);
  await q.screenshot({ path: `${process.env.OUT}/${name}-sheet.png` }); await b.close();
})();
