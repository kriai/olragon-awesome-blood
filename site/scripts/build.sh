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
# The server keeps compressed siblings it finds, so old ones must not outlive their file.
rm -f dist/*.br dist/*.gz
# The server puts this sheet into every page; it is not one of the files under /assets/.
bun scripts/fonts.ts "${SITE_JSON:-../site.json}" dist/fonts.css
blood build wasm.bw_call -o dist/island.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
cp .vendor/blood-web/js/blood-boot.min.js .vendor/blood-web/js/blood-net.min.js .vendor/blood-web/js/blood-motion.min.js dist/
blood build editor_wasm.bw_call -o dist/body.wasm --emit cdylib --target wasm32-unknown-unknown --opt z --lto full
cp .vendor/blood-web/js/blood-canvas2d.min.js .vendor/blood-web/js/blood-gpu.min.js dist/
cp public/body/body-coarse.bmesh public/body/body-fine.bmesh dist/
cp public/body/flow.json dist/body-flow.json
cp public/site.css public/favicon.svg public/body-page.js dist/
[ "${1:-}" = "--assets" ] || blood build awesome_blood.server.main -o dist/server
