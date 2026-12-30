#!/usr/bin/env bun
// Writes what each day changed in the list, newest first, read from the history of data/entries.json.
//   bun site/scripts/changes.ts [--repo <dir>] [--out <file>]     default: site/data/changes.json
// Each committed version of the file is compared with the one before it, so reordering and
// rewording are not reported as a removal and an addition.
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

export type Ref = { repo: string; path: string; name: string };
export type Day = { day: string; added: Ref[]; removed: Ref[] };
export type Version = { day: string; entries: { repo: string; path?: string; name?: string }[] };

const FILE = "data/entries.json";

const refs = (v: Version) =>
  new Map(
    v.entries.map((e) => {
      const path = e.path ?? "";
      const name = e.name || e.repo.split("/").pop()!;
      return [`${e.repo} ${path}`, { repo: e.repo, path, name }] as const;
    }),
  );

/** `versions` oldest first. An entry that comes and goes within one day is not reported. */
export function changesByDay(versions: Version[]): Day[] {
  const days: Day[] = [];
  let before = new Map<string, Ref>(); // the list as it stood when the current day began
  for (let i = 0; i < versions.length; i++) {
    if (versions[i + 1]?.day === versions[i].day) continue;
    const after = refs(versions[i]);
    const added = [...after].filter(([k]) => !before.has(k)).map(([, r]) => r);
    const removed = [...before].filter(([k]) => !after.has(k)).map(([, r]) => r);
    if (added.length || removed.length) days.push({ day: versions[i].day, added, removed });
    before = after;
  }
  return days.reverse();
}

export async function history(repo: string): Promise<Version[]> {
  const { $ } = await import("bun");
  // --follow with --reverse loses commits before a rename, so the order is turned round here.
  const log = await $`git -C ${repo} log --first-parent --follow --name-status --format=%x00%H%x20%ct -- ${FILE}`.text();
  const versions: Version[] = [];
  for (const chunk of log.split("\0").slice(1).reverse()) {
    const [head, ...files] = chunk.trim().split("\n").filter(Boolean);
    const [sha, seconds] = head.split(" ");
    const [status, ...paths] = (files.at(-1) ?? "").split("\t");
    if (!paths.length || status === "D") continue;
    const shown = await $`git -C ${repo} show ${`${sha}:${paths.at(-1)}`}`.text();
    let entries: Version["entries"];
    try {
      entries = JSON.parse(shown).entries;
    } catch {
      console.error(`changes: ${sha.slice(0, 7)} holds no readable JSON, skipped`);
      continue;
    }
    const day = new Date(Number(seconds) * 1000).toISOString().slice(0, 10);
    versions.push({ day, entries });
  }
  return versions;
}

if (import.meta.main) {
  const option = (name: string, fallback: string) => {
    const at = Bun.argv.indexOf(`--${name}`);
    return resolve(at >= 0 ? Bun.argv[at + 1] : fallback);
  };
  const repo = option("repo", resolve(import.meta.dir, "../.."));
  const out = option("out", resolve(import.meta.dir, "../data/changes.json"));
  const days = changesByDay(await history(repo));
  if (!days.length) throw new Error(`changes: no history of ${FILE} in ${repo}`);
  mkdirSync(dirname(out), { recursive: true });
  await Bun.write(out, JSON.stringify(days) + "\n");
  console.log(`${out}: ${days.length} day(s), newest ${days[0].day}`);
}
