// A badge unlocked: the app's own full-screen celebration (rays, confetti, the badge popping in), in slow motion.
const { open, go, record, slowmo } = require("./rec-lib.cjs");
const K = 4;
(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app/statistics", 4000);
  const ids = await page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open("cielo");
    r.onsuccess = () => { const q = r.result.transaction("flights").objectStore("flights").getAll(); q.onsuccess = () => res(q.result.map((f) => f.id)); };
  }));
  console.log("ids", ids.length); await slowmo(page, K); console.log("slow");
  await record(page, "unlock", async () => {
    console.log("rec"); await page.waitForTimeout(300 * K);
    await page.evaluate((s) => window.dispatchEvent(new CustomEvent("geardown:gains", { detail: s })), ids);
    await page.waitForTimeout(8000 * K);
  }, 0, { slow: K });
  await browser.close();
})();
