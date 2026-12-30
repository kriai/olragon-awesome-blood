#!/bin/sh
# Screenshots of the pages at desktop and phone width, for comparing a template change.
#   scripts/shots-template.sh <base-url> <prefix> [path...]   writes docs/design/shots/<prefix>-<page>-<width>.png
set -eu
cd "$(dirname "$0")/.."
BASE="$1"; PREFIX="$2"; shift 2
[ $# -gt 0 ] || set -- / /how /vitals /changes
mkdir -p ../docs/design/shots
for path in "$@"; do
  name=${path#/}; name=${name:-home}
  for size in 1440x1000 390x844; do
    bun scripts/shot-cdp.ts "$BASE$path" "../docs/design/shots/$PREFIX-$name-${size%x*}.png" --w "${size%x*}" --h "${size#*x}" --reduced >/dev/null
  done
done
