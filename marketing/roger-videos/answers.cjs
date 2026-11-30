// Real Roger answers from geardown.app for the demo account, one fresh page per question (responses kept for replay).
const { chromium } = require("playwright");
const fs = require("fs");
const cfg = JSON.parse(fs.readFileSync("/home/user/cielo/apps/mobile/store.config.json", "utf8")).apple.review;
const QS = ["How close am I to my flight time limits?", "What are my next duties?"];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, locale: "en-GB" });
  const p = await ctx.newPage();
  await p.goto("https://geardown.app/en/connexion", { waitUntil: "networkidle", timeout: 90000 });
  await p.locator('input[type="email"]').first().fill(cfg.demoUsername);
  await p.locator('input[type="password"]').first().fill(cfg.demoPassword);
  await p.locator('input[type="password"]').first().press("Enter");
  await p.waitForURL(/\/app/, { timeout: 60000 });
  const all = {};
  for (const q of QS) {
    const bodies = [];
    const h = async (r) => { if (r.url().includes("/api/roger") && r.request().method() === "POST") bodies.push(await r.text().catch(() => "")); };
    await p.goto("https://geardown.app/en/app", { waitUntil: "networkidle", timeout: 90000 });
    await p.waitForTimeout(12000);
    p.on("response", h);
    await p.locator("button.roger-fab").click();
    await p.waitForTimeout(800);
    const box = p.locator("aside textarea").first();
    await box.fill(q);
    await box.press("Enter");
    for (let i = 0; i < 60 && !bodies.some((t) => t.includes('"answer"')); i++) await p.waitForTimeout(1000);
    p.off("response", h);
    all[q] = bodies;
    const last = bodies.map((t) => { try { return JSON.parse(t).answer?.text; } catch { return null; } }).filter(Boolean).pop();
    console.log("Q:", q, "\nA:", (last ?? "(none)").slice(0, 500), "\n");
  }
  fs.writeFileSync(__dirname + "/answers-li.json", JSON.stringify(all));
  await b.close();
})().catch((e) => { console.error(String(e).slice(0, 400)); process.exit(1); });
