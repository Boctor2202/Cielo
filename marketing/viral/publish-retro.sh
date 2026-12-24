#!/bin/sh
# Copies the year-in-review reel to the website (geardown.app/retro/), where the app plays each pilot's own numbers
# live (?play#<base64 JSON>). Run again after any change to year-2026.html, common.*, or the planes.
set -e
cd "$(dirname "$0")"
OUT=../../apps/web/public/retro
mkdir -p $OUT/img
awk '/^<script>$/ && !done {print "<script src=\"land.js\"></script>"; done=1} {print}' year-2026.html > $OUT/year-2026.html
cp common.js common.css $OUT/
cp img/plane-side.png img/plane-gear.png img/plane-top.png $OUT/img/
node -e 'const l=require("../../apps/web/src/lib/server/land-50m.json");require("fs").writeFileSync(process.argv[1],"window.LAND="+JSON.stringify(l.rings)+";")' $OUT/land.js
echo "copied to $OUT"
