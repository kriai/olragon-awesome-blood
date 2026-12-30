#!/usr/bin/env bun
// Builds a release from the last commit and puts it on the server. Uncommitted work is never built.
//   bun site/scripts/deploy.ts              build, upload, switch, restart, verify
//   bun site/scripts/deploy.ts --dry-run    build and assemble only (no ssh)
import { $ } from "bun";
import { chmodSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { brotliCompressSync, gzipSync } from "node:zlib";

const HOST = "awesome-blood";
const BASE = "/srv/awesome-blood";
const SERVICE = "awesome-blood.service";
const KEEP = 3;

const site = new URL("..", import.meta.url).pathname;
const repo = new URL("../..", import.meta.url).pathname;
const dryRun = process.argv.includes("--dry-run");

const id = (await $`git -C ${repo} rev-parse --short HEAD`.text()).trim();
const dirty = (await $`git -C ${repo} status --porcelain -- site data assets site.json`.text()).trim();
if (dirty) console.log(`not in release ${id} (uncommitted):\n${dirty}`);

// Everything below is built from a fresh export of that commit, never from the working tree.
mkdirSync(`${site}dist`, { recursive: true });
for (const old of readdirSync(`${site}dist`)) {
  if (old.startsWith("src-")) rmSync(`${site}dist/${old}`, { recursive: true, force: true });
}
const src = `${site}dist/src-${id}`;
mkdirSync(src);
await $`git -C ${repo} archive --format=tar ${id} | tar -x -C ${src}`;
const clean = `${src}/site/`;
// The history is in git, not in the export, so it is read from the repository.
await $`bun ${clean}scripts/changes.ts --repo ${repo} --out ${src}/data/changes.json`;
await $`sh ${clean}scripts/build.sh --assets`;
await $`sh ${clean}scripts/build-linux.sh`;

// releases/<id>/: server, media and signals (wrappers), their binaries, data/, assets/, dist/
// Pictures and videos live outside the releases, in data/media of the site's own folder.
const out = `${site}dist/release/${id}`;
rmSync(out, { recursive: true, force: true });
for (const dir of ["data", "assets", "dist"]) mkdirSync(`${out}/${dir}`, { recursive: true });
await Bun.write(`${out}/server`, `#!/bin/sh
cd "$(dirname "$(readlink -f "$0")")"
exec ./awesome-blood --root . --assets dist --data ${BASE}/data --media-dir ${BASE}/data/media --vitals proc "$@"
`);
await Bun.write(`${out}/media`, `#!/bin/sh
cd "$(dirname "$(readlink -f "$0")")"
exec ./awesome-blood-media --data data/entries.json --out ${BASE}/data/media "$@"
`);
// The daily run on the server calls this with --data <the folder it may write to>.
await Bun.write(`${out}/signals`, `#!/bin/sh
cd "$(dirname "$(readlink -f "$0")")"
exec ./awesome-blood-signals --root . "$@"
`);
const binaries = ["awesome-blood", "awesome-blood-media", "awesome-blood-signals"];
for (const f of binaries) await Bun.write(`${out}/${f}`, Bun.file(`${clean}dist/linux/${f}`));
for (const f of ["server", "media", "signals", ...binaries]) chmodSync(`${out}/${f}`, 0o755);
await Bun.write(`${out}/site.json`, Bun.file(`${src}/site.json`));
await Bun.write(`${out}/data/entries.json`, Bun.file(`${src}/data/entries.json`));
// A list may have none of these; the server leaves out what has no file.
const optional = {
  "tasks.json": `${src}/data/tasks.json`,
  "scan.json": `${clean}data/scan.json`,
  // The signals job's output is not committed: ship the last one read on this machine.
  "signals.json": `${site}data/signals.json`,
  "changes.json": `${src}/data/changes.json`,
};
for (const [name, from] of Object.entries(optional)) {
  if (!(await Bun.file(from).exists())) continue;
  await Bun.write(`${out}/data/${name}`, Bun.file(from));
  // The signals job writes its file for its owner only; the service may run as another user.
  chmodSync(`${out}/data/${name}`, 0o644);
}
for (const f of ["globe.svg", "github.svg", "x.svg"]) await Bun.write(`${out}/assets/${f}`, Bun.file(`${src}/assets/${f}`));
// The release is read-only on the server, so the compressed siblings are made here.
for (const f of readdirSync(`${clean}dist`, { withFileTypes: true })) {
  if (!f.isFile() || !/\.(css|js|svg|wasm|json|bmesh)$/.test(f.name)) continue;
  const bytes = new Uint8Array(await Bun.file(`${clean}dist/${f.name}`).arrayBuffer());
  await Bun.write(`${out}/dist/${f.name}`, bytes);
  if (bytes.length <= 256) continue;
  await Bun.write(`${out}/dist/${f.name}.br`, brotliCompressSync(bytes));
  await Bun.write(`${out}/dist/${f.name}.gz`, gzipSync(bytes, { level: 9 }));
}
console.log(`release ${id} assembled in ${out}`);
if (dryRun) process.exit(0);

const remote = (script: string) => $`ssh ${HOST} ${script}`;
const release = `${BASE}/releases/${id}`;
const previous = (await remote(`readlink ${BASE}/current || true`).text()).trim();

await remote(`mkdir -p ${release}`);
await $`rsync -a --delete ${out}/ ${HOST}:${release}/`;
// A binary the server's CPU or libc cannot run must fail here, before the switch.
await remote(`touch ${release} && ${release}/awesome-blood --help >/dev/null`);

const switchTo = async (target: string) => {
  await remote(`ln -sfn ${target} ${BASE}/current.new && mv -T ${BASE}/current.new ${BASE}/current`);
  await remote(`sudo systemctl restart ${SERVICE}`);
};
const healthy = async () => {
  for (let i = 0; i < 20; i++) {
    const r = await remote("curl -fsS http://127.0.0.1:8080/healthz").nothrow().quiet();
    if (r.exitCode === 0 && r.text().trim() === "ok") return true;
    await Bun.sleep(500);
  }
  return false;
};

await switchTo(release);
if (!(await healthy())) {
  if (previous && previous !== release) {
    await switchTo(previous);
    throw new Error(`release ${id} did not answer /healthz; back on ${previous}`);
  }
  throw new Error(`release ${id} did not answer /healthz, and there is no earlier release`);
}
console.log(`release ${id} is live and healthy`);

// Keep the newest KEEP releases, and always the one that is live.
await remote(
  `cd ${BASE}/releases && ls -1t | tail -n +${KEEP + 1} | while read -r old; do ` +
    `[ "${BASE}/releases/$old" = "$(readlink -f ${BASE}/current)" ] || rm -rf -- "./$old"; done`,
);