// node build-story.cjs → rec/story/seq.json : windows of other recordings, end to end (paths relative to rec/story/)
const fs = require("fs");
const W = [ // [recording, from s, to s]
  ["dashboard-light", 0.6, 5.45],
  ["import-light", 0, 2.8], ["import-light", 4.0, 7.0], ["import-light", 19.2, 22.47],
  ["audit-light", 0, 2.0], ["audit-light", 3.0, 5.5], ["audit-light", 11.0, 14.46],
  ["roster-light", 0, 3.4], ["ftl-light", 3.0, 6.39],
  ["prebrief-light", 0, 2.7], ["prebrief-light", 7.4, 9.7], ["prebrief-light", 18.6, 20.59],
  ["signature-light", 8.6, 11.6], ["exports-light", 15.4, 18.33],
  ["dashboard-light", 10.5, 13.79],
];
const out = []; let t = 0;
for (const [n, a, b] of W) {
  const s = JSON.parse(fs.readFileSync(`${__dirname}/rec/${n}/seq.json`));
  const i0 = Math.round(a * 30), i1 = Math.round(b * 30);
  if (i1 > s.length) console.warn(`${n}: wants ${b}s, has ${(s.length / 30).toFixed(2)}s`);
  for (let i = i0; i < i1; i++) out.push(`../${n}/${s[Math.min(i, s.length - 1)]}`);
  console.log(`${t.toFixed(2)}  ${n} ${a}-${b}`); t = out.length / 30;
}
fs.writeFileSync(`${__dirname}/rec/story/seq.json`, JSON.stringify(out));
console.log(`total ${(out.length / 30).toFixed(2)} s`);
