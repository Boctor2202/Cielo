// node render.cjs <lang> [snap]  → frames-<lang>/ (30 fps JPEG, several pages in parallel) ; "snap": one picture every 3 s
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const [lang, snap] = process.argv.slice(2), root = path.join(__dirname, ".."), FPS = 30, N = snap ? 1 : 2;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg" };
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(decodeURIComponent(q.url.split("?")[0]))), (e, d) => (e ? r.writeHead(404).end() : r.writeHead(200, { "content-type": TYPES[path.extname(q.url.split("?")[0])] ?? "application/octet-stream" }).end(d)))).listen(0, "127.0.0.1");
  await new Promise((r) => srv.once("listening", r));
  const b = await chromium.launch(), dir = `${__dirname}/${snap ? "snap" : "frames"}-${lang}`;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  await Promise.all([...Array(N).keys()].map(async (w) => {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto(`http://127.0.0.1:${srv.address().port}/guide/guide.html?lang=${lang}`);
    await p.evaluate(() => window.ready); await p.evaluate(() => document.fonts.ready);
    const D = await p.evaluate(() => window.DURATION);
    if (!w) console.log(lang, "duration", D.toFixed(1), "s");
    const n = Math.round(D * FPS), step = snap ? 90 : N;
    for (let i = snap ? 45 : w, k = 0; i < n; i += step, k++) { await p.evaluate((t) => window.setT(t), i / FPS); await p.screenshot({ path: `${dir}/f${String(snap ? k : i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 93 }); }
  }));
  await b.close(); srv.close();
})();
