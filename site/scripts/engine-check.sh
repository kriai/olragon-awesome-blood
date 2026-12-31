#!/bin/sh
# Run ON THE GUEST, as root, after the engine and a release are installed:
#   sh engine-check.sh
# It builds the renderer's cage, then for three addresses starts the engine in its own cgroup (180 MB of memory,
# 160 MB of swap), runs the media job against it, and prints the cgroup's peak and the exit codes.
# Exit 0: the cage stands, every picture was taken and nothing was killed for memory.
# It cannot tell a wrong picture from a right one: look at the files it names.
# On the live server set ENGINE_USER=awesome-media: the firewall lets only that user reach the web.
# This runs in a bare group, not in the service's own sandbox, so a pass here is not yet a pass there.
#   ENGINE_DIR, MEDIA (the media binary), SITE_JSON, ENGINE_USER, CDP_PORT and ENGINE_MODE replace the defaults.
set -u
engine=${ENGINE_DIR:-/srv/awesome-blood/engine/current}
media=${MEDIA:-/srv/awesome-blood/current/awesome-blood-media}
site_json=${SITE_JSON:-/srv/awesome-blood/current/site.json}
user=${ENGINE_USER:-nobody}
port=${CDP_PORT:-9333}
[ "$(id -u)" = 0 ] || { echo "run as root (systemd-run and runuser need it)"; exit 2; }
for f in "$engine/start" "$engine/zane-browser" "$media" "$site_json"; do [ -f "$f" ] || { echo "missing: $f"; exit 2; }; done
command -v curl >/dev/null || { echo "missing: curl"; exit 2; }

work=$(mktemp -d /tmp/engine-check.XXXXXX); chmod 755 "$work"
mkdir "$work/data" "$work/out"
cp "$site_json" "$work/site.json"; cp "$media" "$work/media"; chmod 755 "$work/media"; chmod 644 "$work/site.json"
chown "$user" "$work/out"
failed=0

echo "== kernel $(uname -r); swap $(awk '/SwapTotal/{print int($2/1024)" MB"}' /proc/meminfo)"
echo "== renderer check, as $user"
runuser -u "$user" -- "$engine/zane-browser" --check-renderer 2>&1
rc=$?; echo "check_renderer_exit $rc"; [ $rc = 0 ] || failed=1

# one <name> <field: site or x> <address> <picture files expected>
one() {
  name=$1 unit=ab-engine-check-$1-$$
  echo "== $name $3"
  # A path with no README keeps the job's own downloads out of the measure.
  printf '{"sections":[{"id":"s","title":"s"}],"entries":[{"section":"s","repo":"anomalyco/blood","path":"none","name":"%s","desc":"check","%s":"%s"}]}\n' \
    "$name" "$2" "$3" >"$work/data/$name.json"
  chmod 644 "$work/data/$name.json"
  install -d -o "$user" "$work/profile-$name"
  # A cold start, so the program's own pages are charged to this group (not possible in every guest).
  sync; { echo 3 >/proc/sys/vm/drop_caches; } 2>/dev/null || echo "note: caches not dropped, the peak may read low"
  systemd-run --quiet --unit="$unit" -p Type=exec -p User="$user" -p MemoryMax=180M -p MemorySwapMax=160M -p OOMPolicy=continue \
    -E CDP_PORT="$port" -E PROFILE_DIR="$work/profile-$name/p" ${ENGINE_MODE+-E "ENGINE_MODE=$ENGINE_MODE"} "$engine/start" \
    || { echo "engine did not start"; failed=1; return; }
  cg=/sys/fs/cgroup$(systemctl show -p ControlGroup --value "$unit")
  i=0
  until curl -sf "http://127.0.0.1:$port/json/version" >/dev/null; do
    i=$((i+1)); [ $i -lt 200 ] || break; sleep 0.1
  done
  [ $i -lt 200 ] || { echo "no CDP on 127.0.0.1:$port in 20 s"; failed=1; }
  start=$(date +%s)
  runuser -u "$user" -- timeout 300 "$work/media" --data "$work/data/$name.json" --out "$work/out/$name" \
    --shooter cdp --cdp "http://127.0.0.1:$port/json/version" 2>&1
  rc=$?
  echo "media_exit $rc seconds $(( $(date +%s) - start ))"; [ $rc = 0 ] || failed=1
  # The job exits 0 when a picture fails, so the files are what counts.
  for want in $4; do
    got=$(find "$work/out/$name" -name "$want-*" -type f 2>/dev/null | head -1)
    if [ -n "$got" ]; then echo "picture $got $(wc -c <"$got") bytes"; else echo "picture $want MISSING"; failed=1; fi
  done
  state=$(systemctl is-active "$unit"); echo "engine $state"; [ "$state" = active ] || failed=1
  if [ -r "$cg/memory.peak" ]; then
    echo "memory_peak $(cat "$cg/memory.peak") swap_peak $(cat "$cg/memory.swap.peak") oom_kill $(awk '$1=="oom_kill"{print $2}' "$cg/memory.events")"
    [ "$(awk '$1=="oom_kill"{print $2}' "$cg/memory.events")" = 0 ] || failed=1
  else
    echo "memory_peak unknown: the engine's group is gone"; failed=1
  fi
  [ "$state" = active ] && [ $rc = 0 ] || journalctl -u "$unit" -n 15 --no-pager
  systemctl stop "$unit" 2>/dev/null; systemctl reset-failed "$unit" 2>/dev/null
}
one github site https://github.com/anomalyco/blood "site site2x"
one bloodlang site https://blood-lang.org "site site2x"
one post x https://x.com/samsom32450/status/2132318786804211786 "post"

rm -rf "$work"/profile-*
echo "== pictures and data kept in $work"
[ $failed = 0 ] && echo "RESULT pass" || echo "RESULT FAIL"
exit $failed
