const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto("file://" + __dirname + "/reel.html", { waitUntil: "networkidle" });
  await p.evaluate(() => window.ready);
  await p.evaluate(() => document.fonts.ready);
  const FPS = 30, N = 15 * FPS;
  for (let i = 0; i < N; i++) {
    await p.evaluate((t) => window.setT(t), i / FPS);
    await p.evaluate(async () => { const v = document.getElementById('v6'); if (window.__seek != null) { v.currentTime = window.__seek; await new Promise((r) => (v.readyState >= 2 && !v.seeking ? setTimeout(r, 30) : v.addEventListener('seeked', () => setTimeout(r, 30), { once: true }))); } });
    await p.waitForTimeout(10);
    await p.screenshot({ path: `${__dirname}/frames/f${String(i).padStart(4, "0")}.png` });
  }
  // cover: the hook and the end card
  await p.evaluate(() => window.setT(0.8)); await p.screenshot({ path: __dirname + "/cover.png" });
  await p.evaluate(() => window.setT(5.5)); await p.screenshot({ path: __dirname + "/still-add.png" });
  await p.evaluate(() => window.setT(14.4)); await p.screenshot({ path: __dirname + "/still-end.png" });
  await b.close();
})();
