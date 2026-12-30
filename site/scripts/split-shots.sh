#!/bin/sh
# Screenshots of the site and machine readings: the home strip and /vitals at 1440 and 390, into
# docs/design/shots/split-*.png. Run scripts/build.sh first.
set -eu
cd "$(dirname "$0")/.."
PORT=3358
./dist/server --root .. --assets "$PWD/dist" --host 127.0.0.1 --port "$PORT" --vitals fixture --visitors fixture >/dev/null 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT
until curl -sf -o /dev/null "http://127.0.0.1:$PORT/healthz"; do sleep 0.1; done
for w in 1440 390; do
  h=900
  [ "$w" = 1440 ] || h=844
  bun scripts/shot-cdp.ts "http://127.0.0.1:$PORT/" "../docs/design/shots/split-home-$w.png" --w "$w" --h "$h" --wait 4500
  bun scripts/shot-cdp.ts "http://127.0.0.1:$PORT/vitals" "../docs/design/shots/split-vitals-$w.png" --w "$w" --h 2300 --wait 4500
done
