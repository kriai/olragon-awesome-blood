#!/usr/bin/env bun
// Screenshots of the search on made-up signals: copies the list into a temporary repository
// folder, writes signals.json beside it, serves that folder and shoots with shot-cdp.ts.
// Run scripts/build.sh first.
//   bun site/scripts/shots-find.ts [--port 3381] [--contrast <contrast-check.ts>]
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";

const args = Bun.argv.slice(2);
const opt = (name: string, fallback = "") => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const site = new URL("..", import.meta.url).pathname;
const repo = `${site}..`;
const shots = `${repo}/docs/design/shots`;
const port = opt("port", "3381");
const base = `http://127.0.0.1:${port}`;
const contrast = opt("contrast");

const root = mkdtempSync(`${tmpdir()}/find-shots-`);
mkdirSync(`${root}/data`);
cpSync(`${repo}/data/entries.json`, `${root}/data/entries.json`);
cpSync(`${repo}/assets`, `${root}/assets`, { recursive: true });

// Made-up numbers, spread so that every kind of row shows up: recent, quiet and archived.
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
const { entries } = (await Bun.file(`${repo}/data/entries.json`).json()) as { entries: { repo: string }[] };
const repos = [...new Set(entries.map((e) => e.repo))].map((name, i) => ({
  repo: name,
  stars: i === 0 ? 12400 : (i * 137) % 1900,
  pushed: day(i % 9 === 4 ? 500 : (i * 3) % 40),
  created: day(100 + i * 7),
  license: i % 3 === 0 ? "Apache-2.0" : "MIT",
  archived: i % 11 === 5,
  blood_permille: 1000 - ((i * 71) % 600),
}));
await Bun.write(`${root}/data/signals.json`, JSON.stringify({ checked: new Date().toISOString().slice(0, 19) + "Z", repos, history: [] }));

const server = Bun.spawn(
  [`${site}dist/server`, "--root", root, "--assets", `${site}dist`, "--port", port, "--vitals", "fixture", "--visitors", "none"],
  { stdout: "ignore", stderr: "inherit" },
);
let failed = false;
const run = async (cmd: string[]) => {
  failed = (await Bun.spawn(cmd, { stdout: "inherit", stderr: "inherit" }).exited) !== 0 || failed;
};
try {
  for (let i = 0; !(await fetch(`${base}/healthz`).then((r) => r.ok, () => false)); i++) {
    if (i > 50 || server.exitCode !== null) throw new Error("the server did not start");
    await Bun.sleep(100);
  }
  const pages = [
    ["home", "/", ""],
    ["sorted", "/?sort=stars&archived=0", ""],
    ["search", "/?q=browser&sort=active", ""],
    ["empty", "/?q=zzzz&active=1", ""],
  ];
  for (const [name, path] of pages) {
    for (const [w, h] of [["1440", "1000"], ["390", "900"]]) {
      await run(["bun", `${site}scripts/shot-cdp.ts`, base + path, `${shots}/find-${name}-${w}.png`, "--w", w, "--h", h]);
      if (contrast) await run(["bun", contrast, base + path, "--w", w, "--h", h]);
    }
  }
  // Rows that are dimmed, to look at them and to measure them.
  await run(["bun", `${site}scripts/shot-cdp.ts`, `${base}/`, `${shots}/find-quiet-1440.png`, "--w", "1440", "--h", "900", "--scroll", "li.quiet"]);
} finally {
  server.kill();
  await server.exited;
  rmSync(root, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
