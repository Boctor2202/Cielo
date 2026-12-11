// node build-story.cjs [name] → rec/<name>/seq.json : windows of other recordings, end to end (paths relative to rec/<name>/)
// The windows are in cut/<name>.cjs; "story" (reel 1) is kept here.
const fs = require("fs");
const NAME = process.argv[2] || "story";
const W = NAME !== "story" ? require(`./cut/${NAME}.cjs`) : [ // [recording, from s, to s]
  ["dashboard-light", 0.6, 5.45],
  ["import-light", 0, 2.8], ["import-light", 4.5, 7.5], ["import-light", 19.0, 22.27],
  ["audit-light", 0, 2.0], ["audit-light", 3.0, 5.5], ["audit-light", 9.5, 12.96],
  ["roster-light", 0, 3.4], ["ftl-light", 3.0, 6.39],
  ["prebrief-light", 0, 2.7], ["prebrief-light", 7.4, 9.0], ["prebrief-light", 18.0, 19.14],
  ["signature-light", 9.5, 12.5], ["exports-light", 18.0, 20.93],
  ["dashboard-light", 10.5, 14.64],
];
const out = []; let t = 0;
for (const [n, a, b] of W) {
  const s = JSON.parse(fs.readFileSync(`${__dirname}/rec/${n}/seq.json`));
  const i0 = Math.round(a * 30), i1 = Math.round(b * 30);
  if (i1 > s.length) console.warn(`${n}: wants ${b}s, has ${(s.length / 30).toFixed(2)}s`);
  for (let i = i0; i < i1; i++) out.push(`../${n}/${s[Math.min(i, s.length - 1)]}`);
  console.log(`${t.toFixed(2)}  ${n} ${a}-${b}`); t = out.length / 30;
}
fs.mkdirSync(`${__dirname}/rec/${NAME}`, { recursive: true });
fs.writeFileSync(`${__dirname}/rec/${NAME}/seq.json`, JSON.stringify(out));
console.log(`total ${(out.length / 30).toFixed(2)} s`);
