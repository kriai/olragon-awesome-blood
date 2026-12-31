#!/bin/sh
# Inside the VM, after engine-vm.sh run: does the start contract hold? Listens only on the loopback,
# writes its profile into PROFILE_DIR, stays in the foreground, ends on SIGTERM, leaves no process.
rm -rf /tmp/p; install -d -o engine /tmp/p
runuser -u engine -- env CDP_PORT=9333 PROFILE_DIR=/tmp/p/profile /srv/engine/start >/tmp/p/log 2>&1 &
sleep 8
echo "listen: $(ss -ltnH 'sport = :9333' | awk '{print $4}' | tr '\n' ' ')"
echo "version: $(curl -sf http://127.0.0.1:9333/json/version | tr -d '\n')"
echo "profile files: $(find /tmp/p/profile -type f | wc -l)"
echo "processes: $(pgrep -c -f '^/srv/engine/zane-browser')"
pkill -TERM -o -f '^/srv/engine/zane-browser'
sleep 5
echo "processes after SIGTERM: $(pgrep -c -f '^/srv/engine/zane-browser')"
