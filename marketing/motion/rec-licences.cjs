// Licences, medical and ratings: next expiry, counts, every document with its days left, recency and class-rating revalidation.
const { open, go, scroll, record } = require("./rec-lib.cjs");
(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app/documents");
  await record(page, "licences", async () => {
    await page.waitForTimeout(2200);      // next expiry: Class 1, 25 days left
    await scroll(page, 230, 1300);        // 5 valid · 1 expiring · 1 expired
    await page.waitForTimeout(1600);
    await scroll(page, 700, 2400);        // ratings and medical with their bars
    await page.waitForTimeout(1600);
    await scroll(page, 650, 2200);        // language, other: dangerous goods expired
    await page.waitForTimeout(1800);
    await scroll(page, 650, 2200);        // recent experience, SEP revalidation
    await page.waitForTimeout(1800);
    await scroll(page, 900, 2400);        // notifications
    await page.waitForTimeout(1600);
  }, 800);
  await browser.close();
})();
