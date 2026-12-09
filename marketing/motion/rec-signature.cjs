// Signature: a flight signed by the captain on the pilot's phone, then locked.
const fs = require("fs");
const { open, go, scroll, tap, record: rec } = require("./rec-lib.cjs");
// the page is still loading during the first second: cut it
const record = (p, n, f, t = 600) => rec(p, n, f, t, { skip: 1 });
const W = 390, H = 844, DSF = 3;
/** record() of rec-lib, with JPEG frames: at 1170×2532 the PNG screencast only gives a few frames a second */
async function recordJ(page, name, fn, tail = 600) {
  const cdp = await page.context().newCDPSession(page);
  const shots = [];
  cdp.on("Page.screencastFrame", (f) => { shots.push({ t: f.metadata.timestamp, data: f.data }); cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
  // a still first frame even if nothing moves
  await page.evaluate(() => { const d = document.body.appendChild(Object.assign(document.createElement('i'), { style: 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:.01' })); setTimeout(() => d.remove(), 100); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
  const tStart = Date.now() / 1000;
  await fn();
  await page.waitForTimeout(tail);
  const tEnd = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  const dir = `${__dirname}/rec/${name}`;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  // constant 30 fps: each output frame shows the latest screencast frame at that time
  // the screencast's first frame can be stale (from before the page was cleaned): start at the recording's own start
  const t0 = tStart + 0.25;
  const n = Math.ceil((tEnd - t0) * 30);
  const files = [];
  shots.forEach((s, i) => { const f = `s${String(i).padStart(4, "0")}.jpg`; fs.writeFileSync(`${dir}/${f}`, Buffer.from(s.data, "base64")); files.push(f); });
  const seq = []; let j = 0;
  for (let i = 0; i < n; i++) { const t = t0 + i / 30; while (j + 1 < shots.length && shots[j + 1].t <= t) j++; seq.push(files[j]); }
  fs.writeFileSync(`${dir}/seq.json`, JSON.stringify(seq));
  console.log(`${name}: ${shots.length} shots, ${(n / 30).toFixed(1)} s`);
}


(async () => {
  const { browser, page } = await open();
  await go(page, "/en/app/logbook");
  const href = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")).find((h) => /\/logbook\/[^/]{12,}$/.test(h || "") && !/carry-forward/.test(h)));
  await go(page, href);
  await record(page, "signature", async () => {
    await page.waitForTimeout(1500);
    // the flight, then down to "Get it signed"
    const sign = page.getByRole("button", { name: /Get it signed/ });
    const y = await sign.evaluate((b) => b.getBoundingClientRect().top + window.scrollY - 560);
    await scroll(page, y * 0.35, 1500);
    await page.waitForTimeout(1000);
    await scroll(page, y * 0.65, 2200);
    await page.waitForTimeout(700);
    await tap(page, sign);
    await page.waitForTimeout(1300);
    const dlg = page.getByRole("dialog");
    const name = dlg.locator("input").first();
    await tap(page, name);
    await name.press("Control+a");
    await name.pressSequentially("Capt. A. Moore", { delay: 90 });
    await page.waitForTimeout(600);
    // the captain signs with a finger: pointer events played in the page, frame by frame (fast and smooth)
    await dlg.locator("canvas").evaluate((cv) => new Promise((done) => {
      const r = cv.getBoundingClientRect();
      const strokes = [
        [[30, 100], [55, 55], [80, 112], [105, 48], [130, 110], [150, 70], [175, 95], [200, 58], [230, 102], [262, 66], [290, 96], [318, 72]],
        [[60, 128], [300, 120]],
      ];
      const pts = [];
      strokes.forEach((st, k) => { for (let i = 0; i < st.length - 1; i++) for (let u = 0; u < 1; u += 0.12) pts.push([k, st[i][0] + (st[i + 1][0] - st[i][0]) * u, st[i][1] + (st[i + 1][1] - st[i][1]) * u]); pts.push([k, ...st[st.length - 1]]); });
      const ev = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: r.left + x, clientY: r.top + y, pointerId: 1, pointerType: "touch", isPrimary: true, buttons: type === "pointerup" ? 0 : 1 }));
      let i = 0, cur = -1;
      const step = () => {
        for (let n = 0; n < 9 && i < pts.length; n++, i++) {
          const [k, x, y] = pts[i];
          if (k !== cur) { if (cur >= 0) ev("pointerup", pts[i - 1][1], pts[i - 1][2]); ev("pointerdown", x, y); cur = k; } else ev("pointermove", x, y);
        }
        if (i < pts.length) requestAnimationFrame(step); else { ev("pointerup", pts[i - 1][1], pts[i - 1][2]); done(); }
      };
      requestAnimationFrame(step);
    }));
    await page.waitForTimeout(900);
    // Sign and lock: the gear button
    await tap(page, dlg.getByRole("button", { name: /Sign and lock/ }));
    await page.waitForTimeout(3200);
    await page.mouse.move(380, 30);
    await scroll(page, 300, 1500);
    await page.waitForTimeout(2200);
  }, 400);
  await browser.close();
})();
