// node carousel.cjs → coming-soon-carousel-1..5.jpg (1080×1350)
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  await p.goto("file://" + __dirname + "/carousel.html", { waitUntil: "networkidle" });
  await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
  for (let n = 1; n <= 5; n++) { await p.evaluate((n) => window.show(n), n); await p.screenshot({ path: `${__dirname}/coming-soon-carousel-${n}.jpg`, type: "jpeg", quality: 92 }); }
  await b.close();
})();
