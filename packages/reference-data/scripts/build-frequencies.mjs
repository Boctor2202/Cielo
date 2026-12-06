// Builds the radio frequencies of each aerodrome from OurAirports (public domain):
// https://github.com/davidmegginson/ourairports-data/blob/main/airport-frequencies.csv
// Usage: node scripts/build-frequencies.mjs <airport-frequencies.csv> <airports.json> <out.json>
// Keeps the aerodromes in airports.json. Each frequency: [type, description, MHz as written on a chart ("118.925")],
// in the order a crew uses them: ATIS, delivery, ground, tower, approach, departure, en route, the rest.
import fs from "node:fs";
import Papa from "papaparse";

const [, , input, airportsFile, output] = process.argv;
const airports = JSON.parse(fs.readFileSync(airportsFile, "utf8"));
const keep = new Set(airports.rows.map((r) => r[0]));
const { data } = Papa.parse(fs.readFileSync(input, "utf8"), { header: true, skipEmptyLines: true });

const ORDER = ["ATIS", "AWOS", "ASOS", "CLD", "DEL", "PTD", "PFLT", "GND", "TWR", "AFIS", "A/D", "CTAF", "UNIC", "A/G", "INFO", "RADIO", "RDO", "ATF", "APP", "ARR", "DIR", "RDR", "DEP", "CNTR", "ACC", "FSS"];
const rank = (t) => {
  const i = ORDER.indexOf(t);
  return i < 0 ? ORDER.length : i;
};
const out = {};
for (const r of data) {
  const icao = r.airport_ident;
  const mhz = Number(r.frequency_mhz);
  // VHF airband (and the odd UHF military entry); no zero or misplaced values
  if (!keep.has(icao) || !(mhz >= 108 && mhz < 400)) continue;
  const type = String(r.type || "").trim().toUpperCase() || "MISC";
  const desc = String(r.description || "").replace(/\s+/g, " ").trim();
  (out[icao] ??= []).push([type, desc, mhz.toFixed(3)]);
}
for (const k of Object.keys(out)) {
  const seen = new Set();
  out[k] = out[k]
    .filter((f) => {
      const key = `${f[0]}|${f[2]}`;
      return seen.has(key) ? false : (seen.add(key), true);
    })
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[2].localeCompare(b[2]));
}
fs.writeFileSync(output, JSON.stringify({ source: "OurAirports (public domain)", generatedAt: new Date().toISOString().slice(0, 10), fields: ["type", "description", "mhz"], airports: out }));
console.log(`${Object.keys(out).length} aerodromes -> ${output} (${fs.statSync(output).size} bytes)`);
