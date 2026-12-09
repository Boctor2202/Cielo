const lib = require("./rec-lib.cjs");
const { open, go, scroll, record } = lib;
// rec-lib's tap ring is position:fixed, but record() gives <body> a transform, which pins "fixed" to the page:
// after a scroll the ring would land too high. Clear the transform first.
const tap = async (page, loc) => { await loc.scrollIntoViewIfNeeded(); await page.evaluate(() => { document.body.style.transform = ""; }); await page.waitForTimeout(150); await lib.tap(page, loc); };
// smooth scroll that brings an element to y px from the top of the viewport
async function scrollTo(page, loc, y = 120, ms = 1600) {
  const box = await loc.boundingBox();
  await scroll(page, box.y - y, ms);
}
(async () => {
  const { browser, page } = await open();
  // this sandbox cannot reach maps.gstatic.com (marker sprites): serve a transparent pixel so no broken-image boxes show
  const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
  await page.route(/maps\.gstatic\.com\/mapfiles\/.*\.(png|cur|gif)/, (r) => r.fulfill({ status: 200, contentType: "image/png", body: PIXEL }));
  await go(page, "/en/app/prebriefing", 6000);

  await record(page, "prebrief", async () => {
    await page.waitForTimeout(2600);                                                   // the day's legs, report, max FDP, margin
    await scrollTo(page, page.getByText(/^You$/).first(), 110, 1400);                  // your recency, sleep, documents
    await page.waitForTimeout(2200);
    await scrollTo(page, page.getByText(/^Key points for/).first(), 90, 1500);         // most important NOTAMs first
    await page.waitForTimeout(2400);
    await scrollTo(page, page.getByText(/^Whole rotation$/).first(), 90, 1600);        // the map
    await page.waitForTimeout(1200);
    await tap(page, page.getByRole("button", { name: "LIRF", exact: true }).first());
    await page.waitForTimeout(2400);
    await scrollTo(page, page.getByText(/^Runway favoured by the wind/).first(), 260, 1700); // weather, runway in use
    await page.waitForTimeout(2200);
    await scrollTo(page, page.getByRole("button", { name: /^Departure\s*LFPO/ }).first(), 90, 1800);  // every NOTAM, sorted
    await page.waitForTimeout(1200);
    await tap(page, page.getByRole("button", { name: /^Arrival\s*LIRF/ }).first());
    await page.waitForTimeout(2600);
  }, 600);
  await browser.close();
})();
