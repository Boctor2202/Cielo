// Makes a WebP copy of every app screenshot (public/screens/<lang>/<theme>/<name>.png) and writes their sizes to
// src/content/screen-sizes.json, so <Shot> can serve WebP with a PNG fallback and declare width and height.
// Run after scripts/screenshots.mjs: node scripts/screens-webp.mjs
import sharp from "sharp";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = "public/screens";
const sizes = {};
for (const lang of readdirSync(root)) {
  for (const theme of readdirSync(join(root, lang))) {
    for (const f of readdirSync(join(root, lang, theme)).filter((f) => f.endsWith(".png"))) {
      const src = join(root, lang, theme, f);
      const { width, height } = await sharp(src).metadata();
      await sharp(src).webp({ quality: 82 }).toFile(src.replace(/\.png$/, ".webp"));
      const name = f.replace(/\.png$/, "");
      const prev = sizes[name];
      if (prev && (prev[0] !== width || prev[1] !== height)) console.warn(`${src}: ${width}x${height}, others ${prev.join("x")}`);
      sizes[name] ??= [width, height];
    }
  }
}
writeFileSync("src/content/screen-sizes.json", JSON.stringify(sizes, null, 2) + "\n");
console.log(Object.keys(sizes).length, "screens");
