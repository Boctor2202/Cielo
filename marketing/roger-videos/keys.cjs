const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto("file://" + __dirname + "/reel.html", { waitUntil: "networkidle" });
  await p.evaluate(() => window.ready);
  await p.addStyleTag({ content: ".cap{display:none!important}.phone{top:240px!important;transform:none!important}" });
  for (const [t, name] of [[4.2, "k1-hours"], [7.0, "k2-add"], [8.4, "k3-form"]]) {
    await p.evaluate((x) => window.setT(x), t);
    await p.addStyleTag({ content: ".phone{transform:none!important}" });
    await p.waitForTimeout(200);
    await p.screenshot({ path: `${__dirname}/keys/${name}.png` });
  }
  await b.close();
})();
