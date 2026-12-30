#!/bin/sh
# Builds the Linux x86_64 (glibc) server from a Mac or Linux with Docker: dist/linux/awesome-blood.
# Blood's cross-link needs a Linux sysroot, so the build runs inside one.
set -eu
cd "$(dirname "$0")/.."
docker build -q --platform linux/amd64 -t awesome-blood-build -f scripts/linux.Dockerfile scripts >/dev/null
mkdir -p dist/linux
docker run --rm --platform linux/amd64 \
  -v "$PWD":/src -v awesome-blood-cache:/root/.cache -w /src awesome-blood-build \
  blood build awesome_blood.server.main -o dist/linux/awesome-blood
