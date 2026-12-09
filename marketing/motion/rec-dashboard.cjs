// Dashboard: the home screen of a working pilot, widget by widget.
const { open, go, scroll, tap, record } = require("./rec-lib.cjs");
(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app", 3000);
  // the "Getting started" checklist is for new accounts: closed before the recording
  await page.locator('button[aria-label]').filter({ has: page.locator("svg") }).evaluateAll((bs) => {
    const b = bs.find((x) => /close|dismiss|hide/i.test(x.getAttribute("aria-label") || "") && x.closest("section,div")?.textContent?.includes("Getting started"));
    b?.click();
  });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await record(page, "dashboard", async () => {
    await page.waitForTimeout(1400);
    await scroll(page, 330, 1600);            // total time, PIC, night, IFR
    await page.waitForTimeout(1800);
    await scroll(page, 330, 1500);            // flight hours chart
    await page.waitForTimeout(700);
    await tap(page, page.getByRole("button", { name: "All", exact: true }).first());
    await page.waitForTimeout(1600);
    await tap(page, page.getByRole("button", { name: "12 months", exact: true }).first());
    await page.waitForTimeout(1200);
    await scroll(page, 900, 2200);            // recent flights, goals
    await page.waitForTimeout(1400);
    await scroll(page, 1000, 2400);           // next duty, last flight, recency
    await page.waitForTimeout(1400);
    await scroll(page, 900, 2200);            // expiries, FTL limits
    await page.waitForTimeout(1800);
  }, 400);
  await browser.close();
})();
