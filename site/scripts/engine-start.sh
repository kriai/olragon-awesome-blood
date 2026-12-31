#!/bin/sh
# Installed as /srv/awesome-blood/engine/current/start, beside the zane-browser binary.
# Runs in the foreground with CDP on 127.0.0.1:$CDP_PORT and the profile in $PROFILE_DIR.
# ENGINE_MODE replaces the two mode flags (engine-compat.sh uses it where the cage cannot be built).
set -eu
: "${CDP_PORT:?CDP_PORT is not set}" "${PROFILE_DIR:?PROFILE_DIR is not set}"
here=$(dirname "$(readlink -f "$0")")
mkdir -p "$PROFILE_DIR"
exec "$here/zane-browser" ${ENGINE_MODE---multi-process --js-heap-mb=64} \
  --remote-debugging-port="$CDP_PORT" --user-data-dir="$PROFILE_DIR"
