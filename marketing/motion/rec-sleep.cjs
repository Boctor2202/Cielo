const { open, go, scroll, record } = require("./rec-lib.cjs");
(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app/sleep", 3000);
  await record(page, "sleep", async () => {
    await page.waitForTimeout(1200);
    await scroll(page, 200, 1400);   // local time vs body time
    await page.waitForTimeout(2600);
    await scroll(page, 260, 1400);   // suggested sleep
    await page.waitForTimeout(2800);
    await scroll(page, 330, 1500);   // next duty, readjusting
    await page.waitForTimeout(2400);
    await scroll(page, 420, 1600);   // the last 7 days
    await page.waitForTimeout(2200);
    await scroll(page, 600, 1800);   // duties in body time
    await page.waitForTimeout(2400);
  }, 600);
  await browser.close();
})();
