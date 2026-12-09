const fs = require("fs");
const { open, go, scroll, tap, record } = require("./rec-lib.cjs");
// an export from another logbook app: realistic airline legs
const rows = [["Date","From","To","Off block","On block","Registration","Type","Function","Night","Remarks"]];
const legs = [["LFPG","EGLL","07:05","08:20"],["EGLL","LFPG","09:15","10:25"],["LFPG","LEMD","12:10","14:20"],["LEMD","LFPG","15:15","17:15"],["LFPG","LIRF","06:40","08:45"],["LIRF","LFPG","09:40","11:50"],["LFPG","EDDF","17:30","18:45"],["EDDF","LFPG","19:40","20:55"],["LFPG","LPPT","13:05","15:35"],["LPPT","LFPG","16:30","18:55"],["LFPG","LSGG","06:20","07:25"],["LSGG","LFPG","08:10","09:15"]];
legs.forEach((l, i) => rows.push([`${String(1 + Math.floor(i / 2) * 2).padStart(2, "0")}/11/2026`, l[0], l[1], l[2], l[3], "F-HBNK", "A320", i % 2 ? "PIC" : "Co-pilot", i === 7 ? "1:15" : "", ""]));
const csv = `${__dirname}/rec/_logten-export.csv`;
(async () => {
  fs.mkdirSync(`${__dirname}/rec`, { recursive: true });
  fs.writeFileSync(csv, rows.map((r) => r.join(";")).join("\n"));
  const { browser, page } = await open();
  await go(page, "/en/app/logbook/import");
  await record(page, "import", async () => {
    await page.waitForTimeout(900);
    // the drop zone "receives" the file
    await tap(page, page.getByText(/Drop anything/).first(), { trial: true });
    await page.setInputFiles('input[type="file"]', csv);
    await page.waitForTimeout(1500);
    await scroll(page, 560, 1800);   // column mapping: 10 of 10 recognised
    await page.waitForTimeout(1300);
    await scroll(page, 330, 1300);   // check the import: totals after the import
    await page.waitForTimeout(1800);
    await scroll(page, 600, 1600);   // every total
    await page.waitForTimeout(1300);
    await scroll(page, 1200, 2600);  // flight by flight
    await page.waitForTimeout(500);
    await scroll(page, 1200, 1800);
    await page.waitForTimeout(600);
    const ok = page.getByRole("button", { name: /^Import \(\d+ rows\)/ });
    await ok.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await tap(page, ok);
    await page.waitForTimeout(2600);
  }, 800);
  await browser.close();
})();
