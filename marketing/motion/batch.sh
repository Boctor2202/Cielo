#!/bin/bash
# Re-records and renders the feature videos one after another (one browser at a time), then frees the frames.
cd "$(dirname "$0")"
for n in "$@"; do
  echo "== $n $(date +%T)"
  node rec-$n.cjs || { echo "REC FAIL $n"; continue; }
  node render.cjs $n || { echo "RENDER FAIL $n"; continue; }
  rm -rf frames/$n
done
echo "== done $(date +%T)"
