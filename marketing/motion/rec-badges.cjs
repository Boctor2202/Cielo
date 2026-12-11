// Badges and milestones: hour levels (wings), the logging streak, then the discoveries, on the statistics page.
const { open, go, scroll, tap, record } = require("./rec-lib.cjs");
const top = (page, loc) => loc.evaluate((e) => e.getBoundingClientRect().top);
(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app/statistics", 4000);
  const levels = page.getByText(/^Hour levels$/).first();
  await page.evaluate((y) => window.scrollBy(0, y), (await top(page, levels)) - 110);
  await page.waitForTimeout(1500);
  await record(page, "badges", async () => {
    await page.waitForTimeout(1600);                    // your wings: the hour club and the next one
    const see = page.getByText(/^See the \d+ wings/).first();
    if (await see.count()) {
      await tap(page, see); await page.waitForTimeout(2600);   // every wing, reached or not
      const close = page.getByRole("dialog").getByRole("button", { name: /close|×/i }).first();
      if (await close.count()) await tap(page, close); else await page.keyboard.press("Escape");
      await page.waitForTimeout(900);
    }
    const disc = page.getByText(/^Discoveries/).first();
    await scroll(page, (await top(page, disc)) - 110, 1800);
    await page.waitForTimeout(1500);
    await scroll(page, 800, 3000);                      // the badges earned, with the next one in each series
    await page.waitForTimeout(1200);
    await scroll(page, 800, 3000);
    await page.waitForTimeout(1200);
  }, 600);
  await browser.close();
})();
