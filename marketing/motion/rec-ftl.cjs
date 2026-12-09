const { open, go, scroll, tap, record } = require("./rec-lib.cjs");
(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app/ftl", 3000);
  await record(page, "ftl", async () => {
    await page.waitForTimeout(1200);
    await scroll(page, 470, 1800);   // rolling duty limits
    await page.waitForTimeout(1800);
    await scroll(page, 360, 1500);   // flight time limits
    await page.waitForTimeout(1600);
    await scroll(page, 380, 1500);   // year, 12 months, exceedances
    await page.waitForTimeout(1800);
    await scroll(page, 700, 2400);   // every duty period
    await page.waitForTimeout(1200);
    await scroll(page, 1250, 2600);  // ... down to the settings
    await page.waitForTimeout(1400);
    await scroll(page, 380, 1500);   // rules, base, split duty
    await page.waitForTimeout(1600);
  }, 600);
  await browser.close();
})();
