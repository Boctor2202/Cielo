// Tells Bing, Yandex, Naver and Seznam (IndexNow) that the site's pages changed, so they recrawl them now instead of
// in a few weeks. Bing's index also feeds ChatGPT search and Copilot. Run after a deploy that changes public pages:
//   node scripts/indexnow.mjs
// The key is public by design: IndexNow checks it at https://geardown.app/<key>.txt to prove the site is ours.
const KEY = "729c723c6d3691945d1a2a1d5c226777";
const HOST = "geardown.app";
const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
urls.push(`https://${HOST}/llms.txt`, `https://${HOST}/llms-full.txt`);
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
});
console.log(res.status, res.statusText, `${urls.length} URLs`);
