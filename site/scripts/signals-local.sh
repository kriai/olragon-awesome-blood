#!/bin/sh
# Reads the signals from this Mac with the gh login's token, so a deploy can ship a fresh
# file before the server has egress. Writes data/signals.json and data/signals-etags.json
# (both ignored by git) and prints the run's wall time and peak memory.
#   scripts/signals-local.sh
set -eu
cd "$(dirname "$0")/.."
export PATH="$HOME/.blood/bin:$PATH"
mkdir -p dist data
blood build awesome_blood.signals.main -o dist/signals
# The token goes to the job's environment only: not to a file, an argument or the screen.
GITHUB_TOKEN="$(gh auth token)"
export GITHUB_TOKEN
# -l on macOS, -v with GNU time.
if [ "$(uname)" = Darwin ]; then flag=-l; else flag=-v; fi
exec /usr/bin/time "$flag" ./dist/signals --root .. --data data
