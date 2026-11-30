// Screens of the fixed Roger panel (local), with the demo account and Roger's real answers from geardown.app replayed.
const { chromium } = require("playwright");
const fs = require("fs");
const cfg = JSON.parse(fs.readFileSync("/home/user/cielo/apps/mobile/store.config.json", "utf8")).apple.review;
const answers = JSON.parse(fs.readFileSync(__dirname + "/answers-add.json", "utf8"));
const OUT = __dirname + "/shots/";
const status = JSON.stringify({ enabled: true, usage: { used: 3, limit: 50, paused: false } });
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, locale: "en-GB", colorScheme: "dark", isMobile: true, hasTouch: true })).newPage();
  let queue = [];
  await p.addInitScript({ path: __dirname + "/clean.js" });
  await p.route("**/api/roger", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().method() === "GET" ? status : queue.shift() ?? "{}" }));
  await p.goto("http://localhost:3123/en/connexion", { waitUntil: "networkidle", timeout: 240000 });
  await p.locator('input[type="email"]').first().fill(cfg.demoUsername);
  await p.locator('input[type="password"]').first().fill(cfg.demoPassword);
  await p.locator('input[type="password"]').first().press("Enter");
  await p.waitForURL(/\/app/, { timeout: 240000 });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  for (let i = 0; i < 90 && (await p.locator("text=Your logbook is empty").count()); i++) await p.waitForTimeout(1000);
  await p.goto("http://localhost:3123/en/app", { waitUntil: "networkidle", timeout: 240000 });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await p.waitForTimeout(6000);
  console.log("empty:", await p.locator("text=Your logbook is empty").count());
  
  await p.locator("button.roger-fab").click();
  await p.waitForTimeout(1200);
  await p.screenshot({ path: OUT + "01-panel.png" });
  const qs = Object.keys(answers);
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i];
    if (i) { await p.locator('aside button[aria-label="New conversation"], aside button[title="New conversation"]').first().click().catch(() => {}); await p.waitForTimeout(600); }
    queue = [...answers[q]];
    const box = p.locator("aside textarea").first();
    await box.click();
    for (const f of [0.3, 0.6, 1]) { await box.fill(q.slice(0, Math.round(q.length * f))); await p.screenshot({ path: OUT + `add-t${f}.png` }); }
    await box.press("Enter");
    await p.waitForTimeout(150);
    await p.screenshot({ path: OUT + `add-thinking.png` });
    await p.waitForFunction(() => document.querySelectorAll("aside .whitespace-pre-wrap").length >= 2, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.screenshot({ path: OUT + `add-answer.png` });
  }
  await p.locator("aside button", { hasText: "Open the prefilled flight" }).first().click();
  await p.waitForURL(/(nouveau|new)/, { timeout: 60000 });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await p.waitForTimeout(4000);
  await p.screenshot({ path: OUT + "add-form.png" });
  await p.mouse.wheel(0, 500); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + "add-form2.png" });
  console.log("crash:", await p.locator("text=This page couldn").count());
  await b.close();
})().catch((e) => { console.error(String(e).slice(0, 500)); process.exit(1); });
