#!/bin/sh
# The same check on a real x86-64 kernel: Docker on a Mac runs amd64 under Rosetta, which has neither
# Landlock nor seccomp, so the engine's cage can only be tried in a fully emulated machine (QEMU, slow).
# Memory and pass/fail hold there; times do not.
#   engine-vm.sh boot | run | stop     after engine-check.sh, which lays out <work>/ctx
set -eu
work=${WORK:-/Volumes/DATA/awesome-blood-engine-test}
vm=$work/vm
port=2299
img=debian-13-genericcloud-amd64.qcow2
base=https://cloud.debian.org/images/cloud/trixie/latest
ssh_opts="-i $vm/key -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR"
in_vm() { ssh $ssh_opts -p $port root@127.0.0.1 "$@"; }

case ${1:?boot, run or stop} in
boot)
  mkdir -p "$vm/seed"; cd "$vm"
  [ -f $img ] || curl -fsSL -o $img $base/$img
  curl -fsSL $base/SHA512SUMS | grep " $img\$" | shasum -a 512 -c -
  [ -f key ] || ssh-keygen -q -t ed25519 -N '' -C engine-check -f key
  printf '#cloud-config\ndisable_root: false\nusers:\n  - name: root\n    ssh_authorized_keys: ["%s"]\n' "$(cat key.pub)" >seed/user-data
  printf 'instance-id: engine-check\nlocal-hostname: engine-check\n' >seed/meta-data
  rm -f seed.iso disk.qcow2
  hdiutil makehybrid -quiet -iso -joliet -default-volume-name cidata -o seed.iso seed
  qemu-img create -q -f qcow2 -b $img -F qcow2 disk.qcow2 10G
  qemu-system-x86_64 -accel tcg,thread=multi -cpu max -smp 4 -m 2048 -display none -daemonize -pidfile qemu.pid \
    -serial file:console.log -drive file=disk.qcow2,if=virtio -drive file=seed.iso,media=cdrom \
    -nic user,model=virtio-net-pci,hostfwd=tcp:127.0.0.1:$port-:22
  i=0; until in_vm true 2>/dev/null; do i=$((i+1)); [ $i -lt 120 ] || { echo "no ssh"; exit 1; }; sleep 5; done
  in_vm 'cloud-init status --wait >/dev/null; export DEBIAN_FRONTEND=noninteractive; apt-get update -qq && apt-get install -qq -y --no-install-recommends ca-certificates curl fontconfig fonts-dejavu-core fonts-liberation fonts-noto-core fonts-noto-color-emoji fonts-noto-cjk >/dev/null
    useradd --system --create-home --uid 900 engine
    fallocate -l 512M /swap && chmod 600 /swap && mkswap -q /swap && swapon /swap
    uname -r; cat /sys/kernel/security/lsm; echo'
  ;;
run)
  docker cp "$(docker create --name ab-bun --platform linux/amd64 awesome-blood-engine-run)":/usr/local/bin/bun "$vm/bun"; docker rm ab-bun >/dev/null
  in_vm 'mkdir -p /srv/engine'
  COPYFILE_DISABLE=1 tar -C "$work/ctx" -cf - engine awesome-blood-media test | in_vm 'tar -C /srv --no-same-owner -xf -'
  scp -q $ssh_opts -P $port "$vm/bun" root@127.0.0.1:/usr/local/bin/bun
  here=$(cd "$(dirname "$0")" && pwd)
  scp -q $ssh_opts -P $port "$here/engine-inside.sh" "$here/engine-probe.ts" root@127.0.0.1:/srv/
  scp -q $ssh_opts -P $port "$here/engine-start.sh" root@127.0.0.1:/srv/engine/start
  in_vm 'chmod 755 /srv/engine/start /srv/engine-inside.sh /usr/local/bin/bun; chmod -R a+rX /srv'
  echo "== renderer check, as the engine user"
  in_vm 'runuser -u engine -- /srv/engine/zane-browser --check-renderer 2>&1' || true
  post=$(cat "$work/ctx/test/data/post-id")
  cold='rm -rf /tmp/out /tmp/profile; sync; echo 3 >/proc/sys/vm/drop_caches'
  unit="systemd-run --quiet --scope -p MemoryMax=${MEM:-180M} -p MemorySwapMax=256M"
  [ -z "${ENGINE_MODE+set}" ] || unit="$unit -E 'ENGINE_MODE=$ENGINE_MODE'"
  out=$work/out/${TAG:-vm}; mkdir -p "$out"
  for c in ${CASES:-probe-github probe-bloodlang probe-post media-github media-bloodlang media-post media-whole}; do
    case $c in
      split-*) tool=split arg=/srv/test/data/${c#split-}.json ;;
      probe-github) tool=probe arg=https://github.com/anomalyco/blood ;;
      probe-bloodlang) tool=probe arg=https://blood-lang.org ;;
      probe-post) tool=probe arg=post:$post ;;
      media-*) tool=media arg=/srv/test/data/${c#media-}.json ;;
    esac
    n=1
    while [ $n -le ${RUNS:-3} ]; do
      echo "== $c run $n"
      if [ $tool = split ]; then
        # The engine alone in its 180 MB group, the job outside it, as the engine's doc asks.
        in_vm "$cold; $unit --unit=ab-engine --uid=900 --gid=900 /srv/engine-inside.sh serve >/dev/null 2>&1 &
          sleep 8
          systemd-run --quiet --scope --uid=900 --gid=900 sh -c '/srv/awesome-blood-media --data $arg --out /tmp/out/media --shooter cdp 2>&1; echo job_peak_bytes \$(cat /sys/fs/cgroup\$(cut -d: -f3 /proc/self/cgroup)/memory.peak)'
          cd /sys/fs/cgroup/system.slice/ab-engine.scope; echo engine_peak_bytes \$(cat memory.peak); echo engine_swap_peak_bytes \$(cat memory.swap.peak); echo events \$(tr '\\n' ' ' <memory.events)
          systemctl stop ab-engine.scope" >"$out/$c-$n.log" 2>&1 || echo "ssh exit $?"
      else
        in_vm "$cold; $unit --uid=900 --gid=900 /srv/engine-inside.sh $tool '$arg'" >"$out/$c-$n.log" 2>&1 || echo "ssh exit $?"
      fi
      cat "$out/$c-$n.log"
      rm -rf "$out/$c-$n"; scp -q -r $ssh_opts -P $port root@127.0.0.1:/tmp/out "$out/$c-$n"
      n=$((n+1))
    done
  done
  ;;
stop)
  [ -f "$vm/qemu.pid" ] && kill "$(cat "$vm/qemu.pid")" && echo stopped
  ;;
esac
