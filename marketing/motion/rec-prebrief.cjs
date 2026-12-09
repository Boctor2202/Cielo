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
  await go(page, "/en/app/prebriefing", 6000);
  // this sandbox cannot reach maps.gstatic.com (marker sprites): hide the broken-image boxes it leaves on the map
  await page.addStyleTag({ content: 'img[src*="maps.gstatic.com"]{opacity:0!important}' });
  await record(page, "prebrief", async () => {
    await page.waitForTimeout(1300);
    await scrollTo(page, page.getByText(/^LFPO\s*→\s*LIRF$/).first(), 90, 1500);   // the legs, report, max FDP, margin
    await page.waitForTimeout(2000);
    await scrollTo(page, page.getByText(/^Key points for/).first(), 90, 1500);     // most important NOTAMs first
    await page.waitForTimeout(2400);
    await scrollTo(page, page.getByText(/^Runway favoured by the wind/).first(), 260, 1700); // weather, runway in use
    await page.waitForTimeout(2200);
    await scrollTo(page, page.getByRole("button", { name: /^Departure\s*LFPO/ }).first(), 90, 1800);  // every NOTAM, sorted
    await page.waitForTimeout(1200);
    await tap(page, page.getByRole("button", { name: /^Arrival\s*LIRF/ }).first());
    await page.waitForTimeout(2000);
    await scrollTo(page, page.getByText(/^Whole rotation$/).first(), 90, 2200);   // the map
    await page.waitForTimeout(1600);
    await tap(page, page.getByRole("button", { name: "LIRF", exact: true }).first());
    await page.waitForTimeout(2600);
  }, 600);
  await browser.close();
})();
