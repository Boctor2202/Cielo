// Jobs: offers ranked against the logbook, "My types only", the criteria of an offer, then the CV built from the logbook.
// Only reads: no offer is opened on the employer's site, nothing is sent.
const { open, go, scroll, tap, record } = require("./rec-lib.cjs");
(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app/jobs", 4000);
  await record(page, "jobs", async () => {
    await page.waitForTimeout(1200);
    await scroll(page, 230, 1300);
    await page.waitForTimeout(500);
    const sw = page.getByText(/My types only/).first();
    await tap(page, sw);
    await page.waitForTimeout(1400);
    await scroll(page, 700, 2400);        // the best match, with its criteria
    await page.waitForTimeout(1400);
    await scroll(page, 560, 2200);
    await page.waitForTimeout(1600);
    // client-side navigation to the CV (no reload)
    await page.evaluate(() => { window.scrollTo(0, 0); window.next.router.push("/en/app/cv"); });
    await page.waitForTimeout(2600);
    await scroll(page, 400, 1600);
    await page.waitForTimeout(600);
    const y = await page.evaluate(() => { const h = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && /Thomas Mercier/.test(e.textContent) && e.getBoundingClientRect().height > 20 && getComputedStyle(e).fontSize > "20"); return h ? h.getBoundingClientRect().top + scrollY - 140 : document.body.scrollHeight - 1500; });
    const cur = await page.evaluate(() => scrollY);
    await scroll(page, y - cur, 3200);    // to the CV preview
    await page.waitForTimeout(1600);
    await scroll(page, 420, 2000);
    await page.waitForTimeout(1600);
  }, 800);
  await browser.close();
})();
