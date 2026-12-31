#!/bin/sh
# Does zane-browser's Linux screenshot engine run our media job inside the guest's memory?
#   engine-check.sh [work dir]     DOCKER_CONTEXT picks the Docker host, ENGINE_MODE the engine's mode flags,
#                                  CASES, RUNS, MEM, SWAP, TAG (name of the result folder) narrow a run
# <work dir> holds dl/<the tarball>; results go to <work dir>/out. Run build-linux.sh first.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
work=${1:-/Volumes/DATA/awesome-blood-engine-test}
repo=$(cd "$here/../.." && pwd)
runs=${RUNS:-3}
tag=${TAG:-local}
rm -rf "$work/ctx"; mkdir -p "$work/ctx/engine" "$work/ctx/test/data" "$work/out/$tag"
tar -xzf "$work"/dl/zane-browser-*-linux-x64.tar.gz -C "$work/ctx/engine" --strip-components 1
cp "$here/engine-start.sh" "$here/engine-probe.ts" "$here/engine-inside.sh" "$work/ctx/"
cp "$here/../dist/linux/awesome-blood-media" "$work/ctx/"
cp "$repo/site.json" "$work/ctx/test/"
python3 -I - "$repo/data/entries.json" "$work/ctx/test/data" <<'PY'
import json, sys
list_, out = json.load(open(sys.argv[1])), sys.argv[2]
blood = next(e for e in list_["entries"] if e["repo"] == "anomalyco/blood" and not e.get("path"))
def case(file, **entry):
    json.dump({**list_, "entries": [entry]}, open(f"{out}/{file}.json", "w"))
base = {k: blood[k] for k in ("section", "repo", "desc")}
# A path with no README keeps the job's own downloads out of the one-picture cases.
case("github", **base, path="none", name="github", site="https://github.com/anomalyco/blood")
case("bloodlang", **base, path="none", name="bloodlang", site=blood["site"])
case("post", **base, path="none", name="post", x=blood["x"])
case("whole", **blood)
open(f"{out}/post-id", "w").write(blood["x"].split("/status/")[1].split("?")[0])
PY
cp "$here/engine-check.Dockerfile" "$work/ctx/Dockerfile"
docker build -q --platform linux/amd64 -t awesome-blood-engine-check -f "$here/engine.Dockerfile" "$here" >/dev/null
docker build -q --platform linux/amd64 -t awesome-blood-engine-run "$work/ctx" >/dev/null
echo "== renderer check"
docker run --rm --platform linux/amd64 awesome-blood-engine-run /srv/engine/zane-browser --check-renderer 2>&1 || true
post=$(cat "$work/ctx/test/data/post-id")

# one <name> <tool> <argument>: cold runs, each in a fresh container with the guest's limits.
one() {
  n=1
  while [ $n -le "$runs" ]; do
    echo "== $1 run $n"
    box=ab-engine-$$-$1-$n
    docker run --name "$box" --platform linux/amd64 --memory="${MEM:-180m}" --memory-swap="${SWAP:-436m}" \
      -e ENGINE_MODE="${ENGINE_MODE---multi-process --js-heap-mb=64}" \
      awesome-blood-engine-run /srv/engine-inside.sh "$2" "$3" >"$work/out/$tag/$1-$n.log" 2>&1 || echo "container exit $?"
    cat "$work/out/$tag/$1-$n.log"
    docker inspect -f 'oom_killed {{.State.OOMKilled}}' "$box"
    docker cp "$box:/tmp/out" "$work/out/$tag/$1-$n" >/dev/null
    docker rm "$box" >/dev/null
    n=$((n+1))
  done
}
# split <name> <data file>: the engine alone in its own 180 MB group, the job outside it, as the engine's doc asks.
split() {
  n=1
  while [ $n -le "$runs" ]; do
    echo "== $1 run $n"
    box=ab-engine-$$-$1-$n
    docker run -d --name "$box" --platform linux/amd64 --memory=180m --memory-swap=436m \
      -e ENGINE_MODE="${ENGINE_MODE---multi-process --js-heap-mb=64}" \
      awesome-blood-engine-run /srv/engine-inside.sh serve >/dev/null
    sleep 3
    docker run --rm --platform linux/amd64 --network "container:$box" awesome-blood-engine-run sh -c \
      "/srv/awesome-blood-media --data $2 --out /tmp/media --shooter cdp 2>&1; echo job_peak_bytes \$(cat /sys/fs/cgroup/memory.peak)" | tee "$work/out/$tag/$1-$n.log"
    docker exec "$box" sh -c 'cd /sys/fs/cgroup; echo engine_peak_bytes $(cat memory.peak); echo engine_swap_peak_bytes $(cat memory.swap.peak); echo events $(tr "\n" " " <memory.events); grep -E "^(anon|file) " memory.stat | tr "\n" " "; echo' | tee -a "$work/out/$tag/$1-$n.log"
    docker rm -f "$box" >/dev/null
    n=$((n+1))
  done
}
for c in ${CASES:-probe-github probe-bloodlang probe-post media-github media-bloodlang media-post media-whole split-github split-bloodlang split-post}; do
  case $c in
    probe-github) one $c probe https://github.com/anomalyco/blood ;;
    probe-bloodlang) one $c probe https://blood-lang.org ;;
    probe-post) one $c probe "post:$post" ;;
    split-*) split $c "/srv/test/data/${c#split-}.json" ;;
    media-*) one $c media "/srv/test/data/${c#media-}.json" ;;
  esac
done
