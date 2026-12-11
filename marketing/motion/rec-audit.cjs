// Audit: a logbook with errors (an import with a duplicate and swapped times), found, then one fixed.
const fs = require("fs");
const { open, go, scroll, tap, record } = require("./rec-lib.cjs");
const csv = `${__dirname}/rec/_audit-errors.csv`;
const rows = [
  "Date;From;To;Off block;On block;Registration;Type;Function;Night;Remarks",
  "02/10/2026;EGLF;EGTF;09:10;10:25;G-OSTR;DR40;PIC;;Cross-country",
  "02/10/2026;EGTF;EGLF;11:00;12:20;G-OSTR;DR40;PIC;;",
  "02/10/2026;EGTF;EGLF;11:00;12:20;G-OSTR;DR40;PIC;;Duplicate",
  "03/10/2026;EGLF;EGKB;14:00;13:30;G-OSTR;DR40;PIC;2:00;Swapped times",
];
(async () => {
  fs.mkdirSync(`${__dirname}/rec`, { recursive: true });
  fs.writeFileSync(csv, rows.join("\n"));
  const { browser, page } = await open();
  // before the recording: the import that brings the errors in
  await go(page, "/en/app/logbook/import");
  await page.setInputFiles('input[type="file"]', csv);
  await page.waitForTimeout(2000);
  await page.getByRole("button", { name: /^Import \(\d+ rows\)/ }).click();
  await page.waitForTimeout(2500);
  await go(page, "/en/app/logbook/audit");
  await record(page, "audit", async () => {
    await page.waitForTimeout(1600);
    await scroll(page, 520, 2200);           // every error, flight by flight
    await page.waitForTimeout(1400);
    // the 23:30 block: on-block before off-block
    const long = page.getByText("Open flight").nth(2);  // the "Unusually long block time" warning
    await tap(page, long);
    await page.waitForTimeout(1800);
    await scroll(page, 330, 1200);
    await page.waitForTimeout(500);
    const on = page.getByLabel("On-block");
    await tap(page, on);
    await on.press("Control+a");
    await on.pressSequentially("1530", { delay: 220 });
    await on.blur();
    await page.waitForTimeout(1200);
    const save = page.locator('form button[type="submit"]').first();
    const y = await save.evaluate((b) => b.getBoundingClientRect().top + window.scrollY - 520);
    await scroll(page, y - (await page.evaluate(() => window.scrollY)), 2400);
    await page.waitForTimeout(500);
    await tap(page, save);                    // three greens: down and locked
    await page.waitForTimeout(1900);
    // saved: the app is back on the logbook; its Audit button, inside the app (no reload)
    await page.waitForTimeout(400);
    await page.waitForURL(/\/logbook$/, { timeout: 8000 }).catch(() => {});
    await tap(page, page.locator("a:visible, button:visible", { hasText: /^\s*Audit\s*$/ }).first());
    await page.waitForTimeout(1800);
    await scroll(page, 380, 1600);
    await page.waitForTimeout(1400);
    await scroll(page, -380, 1400);
    await page.waitForTimeout(1000);
  }, 600);
  await browser.close();
})();
