#!/bin/sh
# Starts the built server on fixtures and checks what it answers. Run scripts/build.sh first.
#   scripts/check-local.sh [port]          start, check, stop
#   scripts/check-local.sh second [port]   the same checks on the list in testdata/second/
#   MEDIA_DIR=<folder> ...                 pictures to serve (default: .media-local, if the job ran)
#   BASE=http://host:port scripts/check-local.sh   check a server that already runs
set -eu
cd "$(dirname "$0")/.."
TMP=$(mktemp -d)
PID=""
ROOT=..
PORT=3352
if [ "${1:-}" = "second" ]; then
  shift
  PORT=3353
  # A repository root of its own: the second list's two files beside the shared icons.
  ROOT="$TMP/root"
  mkdir -p "$ROOT/data"
  cp testdata/second/site.json "$ROOT/site.json"
  cp testdata/second/entries.json "$ROOT/data/entries.json"
  cp -R ../assets "$ROOT/assets"
  # A manifest with one screenshot, so /how is checked with everything it says about pictures.
  MEDIA_DIR="$TMP/media"
  mkdir -p "$MEDIA_DIR"
  echo '{"entries":[{"key":"none/none","shot_x":{"file":"a","taken":"2026-12-30"}}]}' >"$MEDIA_DIR/manifest.json"
  bun scripts/contrast.ts "$ROOT/site.json"
fi
PORT="${1:-$PORT}"
# What the checks expect comes from the list's own site.json.
field() { python3 -I -c 'import json,sys; d=json.load(open(sys.argv[1]))
for k in sys.argv[2].split("."): d=d.get(k, "") if isinstance(d, dict) else ""
print(d)' "$ROOT/site.json" "$1"; }
ORIGIN="https://$(field domain)"
INSTRUMENT=$(field instrument)
COUNTED=$(field analytics.vapp)
SCAN=$(field scan)
ENGINE=$(field how.engine.url)
PAGES="/ /how"
[ "$INSTRUMENT" = none ] || PAGES="/ /vitals /how"
[ -z "$SCAN" ] || PAGES="$PAGES /scan"
cleanup() {
  [ -z "$PID" ] || kill "$PID" 2>/dev/null || true
  rm -rf "$TMP"
}
trap cleanup EXIT

if [ -z "${BASE:-}" ]; then
  [ "$ROOT" != .. ] || bun scripts/changes.ts >/dev/null
  BASE="http://127.0.0.1:$PORT"
  if curl -s -o /dev/null -m 1 "$BASE/healthz"; then
    echo "port $PORT is already in use" >&2
    exit 1
  fi
  ./dist/server --root "$ROOT" --assets "$PWD/dist" --host 127.0.0.1 --port "$PORT" --vitals fixture --visitors fixture --media-dir "${MEDIA_DIR:-$PWD/.media-local}" 2>"$TMP/server.log" &
  PID=$!
  i=0
  until curl -sf -o /dev/null "$BASE/healthz"; do
    i=$((i + 1))
    [ "$i" -lt 50 ] || { cat "$TMP/server.log" >&2; exit 1; }
    sleep 0.1
  done
fi

fail() { echo "FAIL: $1" >&2; exit 1; }

for path in $PAGES; do
  out="$TMP/page.html"
  code=$(curl -s -A check-local -o "$out" -w '%{http_code} %{content_type}' "$BASE$path")
  case "$code" in "200 text/html"*) echo "ok $path $code" ;; *) fail "$path answered $code" ;; esac
done

curl -s -o "$TMP/home.html" "$BASE/"
curl -s -A check-local -o "$TMP/vitals.html" "$BASE/vitals"
# Both pages link the list: / must hold every entry name of data/entries.json.
python3 -I - "$TMP/home.html" "$ROOT/data/entries.json" <<'PY' || fail "entries missing from /"
import html, json, re, sys
page = open(sys.argv[1], encoding="utf-8").read()
entries = json.load(open(sys.argv[2], encoding="utf-8"))["entries"]
names = [e.get("name") or e["repo"].split("/")[1] for e in entries]
shown = [html.unescape(m) for m in re.findall(r'<a class="name"[^>]*>([^<]*)</a>', page)]
missing = sorted(set(names) - set(shown))
if missing or len(shown) != len(names):
    print("missing:", missing, "shown", len(shown), "of", len(names))
    sys.exit(1)
print(f"ok / lists all {len(names)} entry names")
PY

if [ "$INSTRUMENT" = none ]; then
  [ "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/vitals")" = "404" ] || fail "/vitals answers without an instrument"
  ! grep -q 'href="/vitals"\|class="trace\|data-bw-island' "$TMP/home.html" || fail "/ still draws the instrument"
  echo "ok / is a calm hero, no /vitals"
else
  grep -q 'class="trace trace-large"' "$TMP/vitals.html" || fail "no trace on /vitals"
  grep -q '<h2>Visitors</h2>' "$TMP/vitals.html" || fail "no visitors section with the fixture"
  curl -s "$BASE/vitals" | grep -q '^This site: CPU .*disk 104 MB' || fail "curl /vitals is not in words"
  echo "ok /vitals has the trace and the fixture visitors, and words for curl"
fi

grep -q 'role="search"' "$TMP/home.html" || fail "no search on /"
curl -s "$BASE/?q=browser&sort=stars" >"$TMP/find.html"
grep -q 'class="entries results"' "$TMP/find.html" || fail "/?q= is not a flat list"
curl -s "$BASE/?q=zzzznothing" | grep -q 'Nothing matches' || fail "no empty state"
echo "ok / searches"

curl -s "$BASE/how" >"$TMP/how.html"
grep -q 'Requests since start' "$TMP/how.html" || fail "no live numbers on /how"
# /how names the media job only where it has run, and the screenshot engine only where it took one.
MANIFEST="${MEDIA_DIR:-$PWD/.media-local}/manifest.json"
if [ ! -f "$MANIFEST" ]; then
  ! grep -q 'media job\|headless browser' "$TMP/how.html" || fail "/how claims a media job that has not run"
elif grep -q '"shot_\(site\|x\)":{' "$MANIFEST"; then
  [ -z "$ENGINE" ] || grep -q "$ENGINE" "$TMP/how.html" || fail "no screenshot engine piece on /how"
else
  grep -q 'media job' "$TMP/how.html" || fail "/how does not name the media job"
  ! grep -q 'headless browser\|Screenshots' "$TMP/how.html" || fail "/how claims screenshots nobody took"
fi
grep -q 'href="/how"' "$TMP/home.html" || fail "/ does not link /how"
echo "ok /how has the numbers and the pieces"

if [ -n "$SCAN" ]; then
  grep -q 'href="/scan"' "$TMP/home.html" || fail "/ does not link /scan"
  curl -s "$BASE/scan" | grep -q 'not read by us yet' || fail "/scan does not say its rows are unread"
  echo "ok /scan says its rows are unread"
else
  ! grep -q 'href="/scan"' "$TMP/home.html" || fail "/ links a /scan that is not there"
  [ "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/scan")" = "404" ] || fail "/scan answers without a scan"
fi
if [ -f "$ROOT/data/tasks.json" ]; then
  grep -q 'href="/?task=learn"' "$TMP/home.html" || fail "no task links on /"
  curl -s "$BASE/?task=learn" >"$TMP/task.html"
  grep -q 'class="entries results"' "$TMP/task.html" || fail "/?task= is not a flat list"
  grep -q 'aria-current="true">Learn Blood<' "$TMP/task.html" || fail "/?task= does not mark its task"
  ! grep -q 'class="rising"' "$TMP/task.html" || fail "a filtered page shows the rising list"
  echo "ok / has the tasks"
else
  ! grep -q 'class="tasks"' "$TMP/home.html" || fail "/ draws an empty task row"
fi

curl -s "$BASE/live.json" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); assert d["now"] and d["ring"]; print("ok /live.json, ring of", len(d["ring"]))' || fail "/live.json"

curl -s "$BASE/vitals.json?after=0" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); assert d["ring"]["ring"] and d["seq"]; print(d["seq"])' >"$TMP/seq" || fail "/vitals.json?after=0"
sleep 2
BOOT=$(curl -s "$BASE/vitals.json?after=0" | python3 -I -c 'import json,sys; print(json.load(sys.stdin)["boot"])')
curl -s "$BASE/vitals.json?after=$(cat "$TMP/seq")&boot=1" | python3 -I -c 'import json,sys; assert json.load(sys.stdin)["ring"]; print("ok /vitals.json, the whole ring for another boot")' || fail "/vitals.json?boot="
curl -s "$BASE/figures.json" | grep -q "\"boot\":$BOOT" || fail "/figures.json has another boot"
curl -s "$BASE/vitals.json?after=$(cat "$TMP/seq")&boot=$BOOT" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); assert d.get("ring") is None and d["samples"]; print("ok /vitals.json, the ring and then", len(d["samples"]), "newer")' || fail "/vitals.json?after="
curl -s "$BASE/figures.json" | python3 -I -c 'import json,sys; assert json.load(sys.stdin)["blood"]; print("ok /figures.json")' || fail "/figures.json"

curl -s -N -m 3 "$BASE/events" >"$TMP/events.txt" || true
n=$(grep -c '^event:' "$TMP/events.txt" || true)
[ "$n" -ge 2 ] || fail "/events sent $n events in 3 s"
echo "ok /events sent $n events in 3 s"

[ "$(curl -s "$BASE/healthz")" = "ok" ] || fail "/healthz"
curl -s "$BASE/robots.txt" | grep -q "Sitemap: $ORIGIN/sitemap.xml" || fail "/robots.txt"
curl -s "$BASE/sitemap.xml" | grep -q "<loc>$ORIGIN/how</loc>" || fail "/sitemap.xml"
[ "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/nope")" = "404" ] || fail "404 page"
# The page carries the font sheet the build fetched for this list, and links it otherwise.
if [ -f dist/fonts.css ] && [ "$ROOT" = .. ]; then
  grep -q '@font-face' "$TMP/home.html" || fail "/ does not carry the font sheet"
  ! grep -q 'href="https://fonts.vappcdn.com/css2' "$TMP/home.html" || fail "/ still links the font sheet"
  echo "ok / carries the font sheet"
else
  grep -q 'href="https://fonts.vappcdn.com/css2' "$TMP/home.html" || fail "/ neither carries nor links the fonts"
  echo "ok / links the font sheet"
fi
for asset in $(grep -ho '/assets/[^"]*' "$TMP/home.html" "$TMP/how.html" | sort -u); do
  head=$(curl -s -D - -o /dev/null "$BASE$asset")
  echo "$head" | grep -q '^HTTP/1.1 200' || fail "$asset is not served"
  echo "$head" | grep -qi 'immutable' || fail "$asset is not immutable"
done
echo "ok healthz, robots, sitemap, 404, assets"

for bad in /media/x/manifest.json /media/..%2f..%2fdata/entries.json /media/a/b.svg; do
  case "$(curl -s --path-as-is -o /dev/null -w '%{http_code}' "$BASE$bad")" in 400|404) ;; *) fail "$bad is served" ;; esac
done
thumb=$(grep -o '/media/[^"]*thumb[^"]*' "$TMP/home.html" | head -1 || true)
if [ -n "$thumb" ]; then
  head=$(curl -s -D - -o /dev/null "$BASE$thumb")
  echo "$head" | grep -qi '^content-type: image/' || fail "$thumb has no image type"
  echo "$head" | grep -qi 'immutable' || fail "$thumb is not immutable"
  echo "ok media: $(grep -o 'class="media-line"' "$TMP/home.html" | wc -l | tr -d ' ') rows with a viewer, unsafe names refused"
else
  echo "ok media: none in this folder, unsafe names refused"
fi

if [ "$ROOT" = .. ]; then
  curl -s "$BASE/body/editor" >"$TMP/body.html"
  grep -q '<svg' "$TMP/body.html" && grep -q 'BodyParts3D' "$TMP/body.html" || fail "/body/editor has no frame or credit"
  curl -s "$BASE/body/editor?view=ascii&set=1" | grep -q 'value="ascii" checked' || fail "/body/editor ignores its query"
  curl -s "$BASE/body" | grep -q 'BodyParts3D' || fail "/body has no text frame"
  ! grep -q 'href="/body' "$TMP/home.html" || fail "/ links the body"
  for f in $(grep -o '/assets/[^"&]*' "$TMP/body.html" | sort -u); do
    curl -s -D - -o /dev/null -H 'Accept-Encoding: br' "$BASE$f" | grep -qi 'immutable' || fail "$f is not immutable"
  done
  # A model is named by its own bytes, so a release that leaves it alone leaves the copy good.
  # The island's addresses are in its props, written as hex.
  MODEL="$(grep -o 'data-bw-props="[0-9a-f]*"' "$TMP/body.html" | cut -d'"' -f2 | xxd -r -p | LC_ALL=C grep -ao '/assets/[0-9a-f]*/body-fine.bmesh' | head -1)"
  [ -n "$MODEL" ] || fail "/body/editor does not name the fine model"
  curl -sD - -o /dev/null "$BASE$MODEL" | grep -qi '^cache-control:.*immutable' || fail "$MODEL is not immutable"
  [ "$(printf %s "$MODEL" | cut -d/ -f3)" != "$(grep -o '/assets/[0-9a-f]*/site.css' "$TMP/body.html" | head -1 | cut -d/ -f3)" ] || fail "$MODEL is named by the release, not by its bytes"
  echo "ok /body and /body/editor"
else
  [ "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/body/editor")" = "404" ] || fail "/body/editor on a list without a body"
fi

[ "$ROOT" != .. ] || curl -s "$BASE/changes" | grep -q '>Added<' || fail "/changes has no history"
curl -s "$BASE/feed.xml" | python3 -I -c 'import sys,xml.dom.minidom as m; d=m.parseString(sys.stdin.buffer.read()); n=len(d.getElementsByTagName("entry")); assert n or sys.argv[1] != ".."; print("ok /feed.xml,", n, "day(s)")' "$ROOT" || fail "/feed.xml"
curl -s "$BASE/index.json" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); n=len(d["entries"]); assert n == len(json.load(open(sys.argv[1]))["entries"]) and "checked" in d; assert len({e["url"] for e in d["entries"]}) == n; print("ok /index.json,", n, "entries with distinct row ids")' "$ROOT/data/entries.json" || fail "/index.json"
curl -s "$BASE/llms.txt" | grep -q "$ORIGIN/index.json" || fail "/llms.txt"
grep -q 'type="application/atom+xml"' "$TMP/home.html" || fail "/ does not name the feed"
curl -s "$BASE/sitemap.xml" | grep -q '/changes</loc>' || fail "/changes not in the sitemap"
echo "ok /changes, /llms.txt, feed link"
# Nothing of the first list shows on another one. /how may name Blood: it is what the server is written in.
if [ "$ROOT" != .. ]; then
  for path in / /changes /llms.txt /feed.xml /sitemap.xml /robots.txt /nope; do
    ! curl -s "$BASE$path" | grep -qiE 'blood|olragon|G-3WS9YQMSPQ|vapp analytics' || { curl -s "$BASE$path" | grep -oiE '.{60}(blood|olragon|G-3WS9|vapp analytics).{60}' | head -5; fail "$path names the first list"; }
  done
  ! grep -qiE 'blood ?browser|zig on v8|debian 13 virtual' "$TMP/how.html" || fail "/how tells the first list's story"
  echo "ok nothing names the first list"
fi
