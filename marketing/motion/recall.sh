#!/bin/bash
cd "$(dirname "$0")"
for n in "$@"; do echo "== $n $(date +%T)"; node rec-$n.cjs 2>&1 | tail -2 || echo "FAIL $n"; done
echo "== done $(date +%T)"
