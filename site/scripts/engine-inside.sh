#!/bin/sh
# Inside the test container: starts the engine as production would, runs one tool against it, reads the cgroup.
#   engine-inside.sh media <data file>   |   engine-inside.sh probe <url | post:id>
rm -rf /tmp/out /tmp/profile; mkdir -p /tmp/out /tmp/profile
# The group this script runs in: "/" inside a container, the scope's own inside the VM.
cg=/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)
t0=$(date +%s%N)
CDP_PORT=9222 PROFILE_DIR=/tmp/profile /srv/engine/start >/tmp/out/engine.log 2>&1 &
engine=$!
i=0
until curl -sf http://127.0.0.1:9222/json/version >/tmp/out/version.json; do
  i=$((i+1)); [ $i -gt 200 ] && { echo "no CDP in 20 s"; break; }; sleep 0.1
done
t1=$(date +%s%N)
echo "ready_ms $(( (t1-t0)/1000000 ))"
echo "idle_peak_bytes $(cat $cg/memory.peak)"
if [ "$1" = serve ]; then wait $engine; exit; fi
# memory.peak stops at the limit, so the unreclaimable part (anon + shmem) is sampled beside it.
(max=0; while :; do
   now=$(awk '$1=="anon"||$1=="shmem"{s+=$2} END{printf "%d",s}' $cg/memory.stat)
   [ "$now" -gt "$max" ] && { max=$now; echo $max >/tmp/out/anon_peak; }
   sleep 0.1
 done) &
sampler=$!
if [ "$1" = media ]; then
  timeout 300 /srv/awesome-blood-media --data "$2" --out /tmp/out/media --shooter cdp 2>&1
else
  timeout 120 bun /srv/engine-probe.ts "$2" /tmp/out 2>&1
fi
rc=$?
t2=$(date +%s%N)
echo "tool_exit $rc"
echo "tool_ms $(( (t2-t1)/1000000 ))"
echo "engine_alive $(kill -0 $engine 2>/dev/null && echo yes || echo no)"
echo "limit_bytes $(cat $cg/memory.max)"
echo "peak_bytes $(cat $cg/memory.peak)"
echo "swap_peak_bytes $(cat $cg/memory.swap.peak)"
echo "events $(tr '\n' ' ' <$cg/memory.events)"
grep -E '^(anon|file) ' $cg/memory.stat | tr '\n' ' '; echo
echo "anon_peak_bytes $(cat /tmp/out/anon_peak)"
kill $sampler $engine 2>/dev/null; wait $engine 2>/dev/null
echo "--- engine log"; tail -15 /tmp/out/engine.log
