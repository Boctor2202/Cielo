// screenshot a page at phone size: node probe.cjs <path> <out> [scrollY]
const { open, go } = require("./rec-lib.cjs");
(async () => {
  const { browser, page } = await open();
  for (const [p, out, y] of JSON.parse(process.argv[2])) {
    await go(page, p);
    if (y) await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(500);
    await page.screenshot({ path: out, scale: "css", fullPage: true });
  }
  await browser.close();
})();
