const fs = require("fs"); const { execSync } = require("child_process");
const lib = require("./rec-lib.cjs");
const { open, go, scroll, record } = lib;
// rec-lib's tap ring is position:fixed, but record() gives <body> a transform, which pins "fixed" to the page:
// after a scroll the ring would land too high. Clear the transform first.
const tap = async (page, loc) => { await loc.scrollIntoViewIfNeeded(); await page.evaluate(() => { document.body.style.transform = ""; }); await page.waitForTimeout(150); await lib.tap(page, loc); };
async function scrollTo(page, loc, y = 120, ms = 1600) { const box = await loc.boundingBox(); await scroll(page, box.y - y, ms); }
const FMT = /^FAA logbook PDF/, PERIOD = "Last 12 months";
(async () => {
  const { browser, page } = await open();
  const tmp = `${__dirname}/rec/_export`; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  // pre-pass: the same export, to show the real PDF it produces at the end of the recording
  await go(page, "/en/app/logbook/export");
  await page.getByText(FMT).first().click();
  await page.getByRole("button", { name: PERIOD, exact: true }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^Generate/ }).click()]);
  await dl.saveAs(`${tmp}/logbook.pdf`);
  execSync(`pdftoppm -f 2 -l 2 -r 160 -png ${tmp}/logbook.pdf ${tmp}/p`);
  const png = fs.readdirSync(tmp).find((f) => f.startsWith("p") && f.endsWith(".png"));
  const dataUrl = "data:image/png;base64," + fs.readFileSync(`${tmp}/${png}`).toString("base64");
  const fileName = dl.suggestedFilename();
  console.log("pdf", fileName, execSync(`pdfinfo ${tmp}/logbook.pdf | grep -E "Pages|Page size"`).toString().trim());

  await go(page, "/en/app/logbook/export");
  page.on("download", (d) => d.cancel().catch(() => {}));
  await record(page, "exports", async () => {
    await page.waitForTimeout(1300);
    await scroll(page, 200, 1400);          // every authority's format
    await page.waitForTimeout(1200);
    await tap(page, page.getByText(FMT).first());
    await page.waitForTimeout(1300);
    await scrollTo(page, page.getByText("Period", { exact: true }).first(), 220, 1500);
    await page.waitForTimeout(700);
    await tap(page, page.getByRole("button", { name: PERIOD, exact: true }));
    await page.waitForTimeout(1200);
    await scrollTo(page, page.getByRole("button", { name: /^Generate/ }), 560, 1500);
    await page.waitForTimeout(1000);
    await tap(page, page.getByRole("button", { name: /^Generate/ }));
    await page.waitForTimeout(900);
    // the PDF it just made, opened like the iPhone's preview: page 1, then a slow zoom on the columns
    await page.evaluate(([src, name]) => {
      document.body.style.transform = "";   // a transformed body would anchor the fixed sheet to the page, not the screen
      const o = document.createElement("div");
      o.style.cssText = "position:fixed;inset:0;z-index:99998;background:#111418;transform:translateY(100%);transition:transform .5s cubic-bezier(.2,.8,.2,1);display:flex;flex-direction:column;font-family:-apple-system,Manrope,sans-serif";
      o.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;color:#fff;font-size:15px;border-bottom:1px solid #2a2f36"><span style="color:#22C55E;font-weight:600">Done</span><span style="font-weight:600;max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${name}</span><span style="color:#22C55E">⇪</span></div>
        <div style="flex:1;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:10px"><img id="__pdf" src="${src}" style="width:100%;background:#fff;box-shadow:0 10px 40px rgba(0,0,0,.6);transform-origin:0 0;transition:transform 4.5s cubic-bezier(.45,0,.25,1)"></div>`;
      document.body.appendChild(o);
      requestAnimationFrame(() => requestAnimationFrame(() => { o.style.transform = "translateY(0)"; }));
      const im = () => document.getElementById("__pdf");
      setTimeout(() => { im().style.transform = "scale(2.2)"; }, 1700);                                   // date, aircraft, route
      setTimeout(() => { im().style.transition = "transform 3.2s cubic-bezier(.45,0,.25,1)"; im().style.transform = "scale(2.2) translate(0,-46%)"; }, 5000); // page totals, brought forward, grand total
    }, [dataUrl, fileName]);
    await page.waitForTimeout(9000);
  }, 400);
  await browser.close();
})();
