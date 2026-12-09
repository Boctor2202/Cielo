// Roster: the month of duties, subscribing to the airline calendar link, then the list of duties. Demo data;
// the link is typed but never subscribed (no request leaves the browser).
const { open, go, scroll, tap, record } = require("./rec-lib.cjs");
(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app/roster");
  await record(page, "roster", async () => {
    await page.waitForTimeout(1200);
    await scroll(page, 250, 1600);        // the month: flights, standby, sim, days off
    await page.waitForTimeout(2200);
    await scroll(page, -250, 1000);
    await page.waitForTimeout(400);
    await tap(page, page.getByRole("button", { name: /Import a schedule/ }));
    await page.waitForTimeout(1500);
    const link = page.getByPlaceholder(/webcal/);
    await tap(page, link);
    await page.waitForTimeout(300);
    await link.pressSequentially("webcal://crew.example-airline.com/roster.ics", { delay: 55 });
    await page.waitForTimeout(1600);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    const close = page.getByRole("button", { name: /close/i });
    if (await close.count()) { await close.first().click().catch(() => {}); }
    await page.waitForTimeout(900);
    await tap(page, page.getByRole("button", { name: /^List$/ }));
    await page.waitForTimeout(1600);
    await scroll(page, 420, 2200);        // every duty, in UTC
    await page.waitForTimeout(2000);
  }, 800);
  await browser.close();
})();
