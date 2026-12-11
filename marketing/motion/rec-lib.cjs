// Records the real Geardown web app (demo data, phone size) as a PNG frame sequence, through the CDP screencast.
const { chromium } = require("playwright");
const fs = require("fs");
const BASE = process.env.BASE || "https://geardown.app";
const W = 390, H = 844, DSF = +(process.env.DSF || 2);
// THEME=light records the light theme into rec/<name>-light
const THEME = process.env.THEME === "light" ? "light" : "dark";

async function open() {
  // without the flag the screencast stays at 1× (390 px wide) whatever the context's deviceScaleFactor
  const browser = await chromium.launch({ args: [`--force-device-scale-factor=${DSF}`] });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, colorScheme: THEME, locale: "en-GB", timezoneId: "Europe/Paris", isMobile: true, hasTouch: true });
  await ctx.addInitScript((t) => localStorage.setItem("cielo-theme", t), THEME);
  const page = await ctx.newPage();
  await page.goto(BASE + "/en/login?demo=1", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /demo data/i }).first().click();
  await page.waitForURL("**/en/app", { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open("cielo"); q.onsuccess = () => r(q.result); });
    const ps = await new Promise((r) => { const q = db.transaction("pilots").objectStore("pilots").getAll(); q.onsuccess = () => r(q.result); });
    await new Promise((r) => { const t = db.transaction("pilots", "readwrite"); for (const p of ps) t.objectStore("pilots").put({ ...p, subscriptionTier: "premium", subscriptionExpiresAt: null }); t.oncomplete = r; });
  });
  return { browser, ctx, page };
}

const clean = (page) => page.evaluate(() => {
  document.querySelectorAll('main p[class*="border-accent/40"]').forEach((e) => e.remove());
  const s = document.getElementById("__rec_css") || document.head.appendChild(Object.assign(document.createElement("style"), { id: "__rec_css" }));
  s.textContent = "::-webkit-scrollbar{display:none} *{scrollbar-width:none} nextjs-portal{display:none!important} p[class*=\"border-accent/40\"]{display:none!important}";
});

/** go to a page and wait until it settled, before recording starts */
async function go(page, path, wait = 2500) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(wait);
  await clean(page);
}

/** smooth scroll of the page (or of a scroller) by dy px over ms.
 *  While recording, the scroll is captured frame by frame (one sharp screenshot per 1/30 s of scroll),
 *  since the live screencast only gives 10-15 frames a second and a moving page needs all 30. */
const ease3 = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
async function scroll(page, dy, ms = 1200, sel = null) {
  if (REC.on) return stepped(page, Math.round(ms / 1000 * 30), (k) => page.evaluate(([dy, sel, y]) => {
    const el = sel ? document.querySelector(sel) : document.scrollingElement;
    if (window.__y0 === undefined) window.__y0 = el.scrollTop;
    el.scrollTop = window.__y0 + y;
  }, [dy, sel, dy * ease3(k)]), () => page.evaluate(() => { delete window.__y0; }));
  return page.evaluate(([dy, ms, sel]) => new Promise((done) => {
    const el = sel ? document.querySelector(sel) : document.scrollingElement;
    const y0 = el.scrollTop, t0 = performance.now();
    const ease = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); el.scrollTop = y0 + dy * ease(k); k < 1 ? requestAnimationFrame(step) : done(); };
    requestAnimationFrame(step);
  }), [dy, ms, sel]);
}

/** n frames made one by one: set(k) puts the page at progress k (0..1], then a screenshot is taken */
async function stepped(page, n, set, done = async () => {}) {
  REC.segs.push({ live: [REC.liveStart, Date.now() / 1000] });
  const frames = [];
  for (let i = 1; i <= n; i++) {
    await set(i / n);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const { data } = await REC.cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 92 });
    frames.push(data);
  }
  await done();
  REC.segs.push({ frames });
  REC.liveStart = Date.now() / 1000;
}

/** a visible finger tap: a ring drawn where the tap lands, then the click */
async function tap(page, locator, opts = {}) {
  const box = await locator.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.evaluate(([x, y, RING]) => {
    const d = document.createElement("div");
    d.style.cssText = `position:fixed;left:${x - 28}px;top:${y - 28}px;width:56px;height:56px;border-radius:50%;background:${RING[0]};border:2px solid ${RING[1]};z-index:99999;pointer-events:none;transform:scale(.4);opacity:0;transition:transform .35s ease-out,opacity .35s ease-out`;
    document.body.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = "scale(1)"; d.style.opacity = "1"; });
    setTimeout(() => { d.style.opacity = "0"; d.style.transform = "scale(1.4)"; }, 380);
    setTimeout(() => d.remove(), 800);
  }, [x, y, THEME === "light" ? ["rgba(15,23,42,.18)", "rgba(15,23,42,.55)"] : ["rgba(255,255,255,.35)", "rgba(255,255,255,.85)"]]);
  await page.waitForTimeout(380);
  await locator.click(opts);
}

/** records what happens on the page while fn runs: frames-<name>/ PNGs at a constant 30 fps */
/** opts.skip: seconds cut at the start (e.g. a page still loading) */
const REC = { on: false };
async function record(page, name, fn, tail = 600, opts = {}) {
  const cdp = await page.context().newCDPSession(page);
  const shots = [];
  cdp.on("Page.screencastFrame", (f) => { shots.push({ t: f.metadata.timestamp, data: f.data }); cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
  // a still first frame even if nothing moves
  await page.evaluate(() => { const d = document.body.appendChild(Object.assign(document.createElement('i'), { style: 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:.01' })); setTimeout(() => d.remove(), 100); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
  const tStart = Date.now() / 1000;
  // the screencast's first frame can be stale (from before the page was cleaned): start at the recording's own start
  Object.assign(REC, { on: true, cdp, segs: [], liveStart: tStart + 0.25 + (opts.skip || 0) });
  try { await fn(); await page.waitForTimeout(tail); } finally { REC.on = false; }
  REC.segs.push({ live: [REC.liveStart, Date.now() / 1000] });
  await cdp.send("Page.stopScreencast");
  const dir = `${__dirname}/rec/${name}${THEME === "light" ? "-light" : ""}`;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const put = (data) => { const f = `m${String(put.n++).padStart(4, "0")}.jpg`; fs.writeFileSync(`${dir}/${f}`, Buffer.from(data, "base64")); return f; };
  put.n = 0;
  // live parts: constant 30 fps, each output frame shows the latest screencast frame at that time;
  // scrolls: their own frames, one per 1/30 s. No interpolation, so nothing is smeared.
  const seq = []; const saved = new Map();
  for (const s of REC.segs) {
    if (s.frames) { for (const d of s.frames) seq.push(put(d)); continue; }
    const [a, b] = s.live; const k = opts.slow || 1; const n = Math.round((b - a) * 30 / k); let j = 0;
    for (let i = 0; i < n; i++) {
      const t = a + i * k / 30; while (j + 1 < shots.length && shots[j + 1].t <= t) j++;
      if (!shots.length) break;
      if (!saved.has(j)) saved.set(j, put(shots[j].data));
      seq.push(saved.get(j));
    }
  }
  fs.writeFileSync(`${dir}/seq.json`, JSON.stringify(seq));
  const n = seq.length;
  console.log(`${name}: ${shots.length} shots, ${(n / 30).toFixed(1)} s`);
}

// Slow motion: the page runs k times slower (CSS animations, timers, animation frames), recorded in real time
// and sped back up by record(..., { slow: k }), so fast animations get k times more frames.
async function slowmo(page, k) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable"); await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / k });
  await page.evaluate((k) => {
    const st = window.setTimeout.bind(window), raf = window.requestAnimationFrame.bind(window);
    window.setTimeout = (f, d = 0, ...a) => st(f, d * k, ...a);
    // each callback waits k frames (a shared counter could starve some of them)
    window.requestAnimationFrame = (f) => { let c = 0; return raf(function tick(ts) { if (++c < k) return raf(tick); f(ts / k); }); };
  }, k);
}

module.exports = { slowmo, open, go, scroll, tap, record, clean, BASE };
