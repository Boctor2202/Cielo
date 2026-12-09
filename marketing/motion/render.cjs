// node render.cjs <name> → out/<name>.mp4 (+ cover) : frames through window.setT(t) at 30 fps, then ffmpeg
const { chromium } = require("playwright");
const fs = require("fs"); const { execSync } = require("child_process");
const name = process.argv[2], only = process.argv[3] ? process.argv[3].split(",").map(Number) : null;
(async () => {
  const b = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript((s) => { window.SEQ = s; }, JSON.parse(fs.readFileSync(`${__dirname}/rec/${name}/seq.json`)));
  await p.goto(`file://${__dirname}/scene.html?v=${name}`, { waitUntil: "networkidle" });
  await p.evaluate(() => window.ready);
  const dur = await p.evaluate(() => window.DUR);
  const dir = `${__dirname}/frames/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const times = only ?? [...Array(Math.round(dur * 30)).keys()].map((i) => i / 30);
  for (let i = 0; i < times.length; i++) { await p.evaluate((t) => window.setT(t), times[i]); await p.screenshot({ path: `${dir}/f${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92 }); }
  await b.close();
  if (only) return console.log(`${times.length} stills in ${dir}`);
  fs.mkdirSync(`${__dirname}/out`, { recursive: true });
  execSync(`ffmpeg -v error -y -framerate 30 -i ${dir}/f%04d.jpg -c:v libx264 -pix_fmt yuv420p -crf 18 -preset slow -movflags +faststart ${__dirname}/out/${name}.mp4`);
  console.log(`out/${name}.mp4 ${dur.toFixed(1)} s`);
})();
