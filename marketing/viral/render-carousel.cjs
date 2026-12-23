const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  await p.goto(`file://${__dirname}/christmas-carousel.html`, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  for (let i = 1; i <= 6; i++) await (await p.$("#sl" + i)).screenshot({ path: `${process.env.OUT || __dirname}/christmas-${i}.png` });
  await p.setViewportSize({ width: 1620, height: 675 });
  await p.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;width:1620px">${[1,2,3,4,5,6].map(i=>`<img style="width:540px" src="file://${process.env.OUT || __dirname}/christmas-${i}.png">`).join("")}</body>`);
  await b.close();
})();
