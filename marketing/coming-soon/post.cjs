// node post.cjs → coming-soon-post.jpg (+ -nodate)
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  for (const v of [""]) {
    await p.goto("file://" + __dirname + "/post.html" + (v ? "#nodate" : ""), { waitUntil: "networkidle" });
    await p.reload({ waitUntil: "networkidle" });
    await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${__dirname}/coming-soon-post${v ? "-" + v : ""}.jpg`, type: "jpeg", quality: 92 });
  }
  await b.close();
})();
