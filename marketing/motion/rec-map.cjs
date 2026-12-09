// Map: every route flown, with the career figures; filters by period.
const { open, go, scroll, tap, record } = require("./rec-lib.cjs");
// Google Maps' marker overlay images come from maps.gstatic.com, which this sandbox cannot reach: a transparent pixel
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
(async () => {
  const { browser, page } = await open();
  await page.route(/maps\.gstatic\.com\/mapfiles\/.*\.(png|cur|gif)/, (r) => r.fulfill({ status: 200, contentType: "image/png", body: PIXEL }));
  await go(page, "/en/app/map", 9000);
  await record(page, "map", async () => {
    await page.waitForTimeout(1600);
    await tap(page, page.getByRole("button", { name: "Last 12 months" }).first());
    await page.waitForTimeout(2200);
    await tap(page, page.getByRole("button", { name: "2025", exact: true }).first());
    await page.waitForTimeout(2200);
    await tap(page, page.getByRole("button", { name: "All years" }).first());
    // the pointer off the map, so the map's own controls do not open on hover
    await page.mouse.move(380, 30);
    await page.waitForTimeout(1800);
    await scroll(page, 420, 2000);            // the map itself
    await page.waitForTimeout(2600);
    await scroll(page, 400, 1800);
    await page.waitForTimeout(2600);
    await scroll(page, -820, 2200);
    await page.waitForTimeout(1600);
  }, 400);
  await browser.close();
})();
