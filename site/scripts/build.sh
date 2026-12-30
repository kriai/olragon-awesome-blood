#!/bin/sh
# Builds the files the server serves under /assets/ (into dist/), and the server itself.
#   scripts/build.sh            assets + a server for this machine (dist/server)
#   scripts/build.sh --assets   assets only
set -eu
cd "$(dirname "$0")/.."
export PATH="$HOME/.blood/bin:$PATH"

WEB_REV=$(sed -n 's/.*blood-web.git", rev: "\([0-9a-f]*\)".*/\1/p' server/package.blood | head -1)
if [ ! -d .vendor/blood-web/.git ]; then
  git clone -q https://github.com/anomalyco/blood-web.git .vendor/blood-web
fi
git -C .vendor/blood-web checkout -q "$WEB_REV" 2>/dev/null || {
  git -C .vendor/blood-web fetch -q origin "$WEB_REV"
  git -C .vendor/blood-web checkout -q "$WEB_REV"
}

# The WebAssembly linker: $BLOOD_WASM_LD, then PATH, then the one Rust ships.
if [ -z "${BLOOD_WASM_LD:-}" ] && ! command -v wasm-ld >/dev/null 2>&1; then
  for ld in "$HOME"/.rustup/toolchains/stable-*/lib/rustlib/*/bin/gcc-ld/wasm-ld; do
    [ -x "$ld" ] && export BLOOD_WASM_LD="$ld"
  done
fi

# A list whose text cannot be read on its ground is not built.
bun scripts/contrast.ts "${SITE_JSON:-../site.json}"

mkdir -p dist
blood build wasm.bw_call -o dist/island.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
cp .vendor/blood-web/js/blood-boot.min.js .vendor/blood-web/js/blood-net.min.js .vendor/blood-web/js/blood-motion.min.js dist/
cp public/site.css public/favicon.svg dist/
[ "${1:-}" = "--assets" ] || blood build awesome_blood.server.main -o dist/server
