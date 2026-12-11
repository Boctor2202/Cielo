// Layover: the layovers list, the Lisbon layover (local time, sleep, weather), the hotel picked from Google,
// then the places around the hotel ranked by rating.
const { open, go, scroll, tap, record } = require("./rec-lib.cjs");
const box = (page, loc) => loc.evaluate((e) => e.getBoundingClientRect().top);
(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app/layovers", 4000);
  const lis = page.locator('main a[href*="/app/layovers/"]').filter({ hasText: /Lisbon|LPPT/ }).first();
  await record(page, "layover", async () => {
    await page.waitForTimeout(1500);
    await tap(page, lis);
    await page.waitForURL(/\/app\/layovers\/[^/]+$/, { timeout: 15000 });
    await page.waitForTimeout(2600);
    await scroll(page, 300, 1500);                      // local time, sleep, weather
    await page.waitForTimeout(900);
    const hotel = page.locator("#hotel-name");
    await scroll(page, (await box(page, hotel)) - 200, 1600);
    await page.waitForTimeout(400);
    await tap(page, hotel);
    await hotel.fill("");
    await page.waitForTimeout(300);
    await hotel.pressSequentially("Tivoli", { delay: 140 });
    await page.locator('#hotel-list [role="option"]').first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(1300);
    await tap(page, page.locator('#hotel-list [role="option"]').first());
    await page.waitForTimeout(1500);
    const things = page.getByText(/^Things to do near/).first();
    await scroll(page, (await box(page, things)) - 110, 2000);
    await page.locator("main ol li").first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(2500);                    // the photos come in
    await scroll(page, 700, 2400);                      // ranked by rating
    await page.waitForTimeout(1200);
    await scroll(page, 700, 2400);
    await page.waitForTimeout(1200);
    await scroll(page, -1400 - 0, 1800);
    await page.waitForTimeout(300);
    await tap(page, page.getByRole("button", { name: /^Bars$/ }).first());
    await page.waitForTimeout(3000);
    await scroll(page, 600, 2200);
    await page.waitForTimeout(1200);
  }, 600);
  await browser.close();
})();
