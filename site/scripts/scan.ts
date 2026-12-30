#!/usr/bin/env bun
// Finds public repositories that hold a package.blood file and writes site/data/scan.json, the data
// of the /scan page. It runs at build time on the maintainer's machine through `gh` (code search
// needs a signed-in user); it never reads or writes a token itself.
//   bun site/scripts/scan.ts
//
// Code search returns at most 1,000 hits per query, so the file-size range is split in halves until
// each part fits.
import { $ } from "bun";

const repo = new URL("../..", import.meta.url).pathname;
const OUT = `${repo}site/data/scan.json`;
const TERM = "filename:package.blood";
const KEEP = 300;
const MAX_SIZE = 393_216; // code search does not index larger files
const SEARCH_GAP_MS = 6_500; // code search allows 10 calls a minute

type Hit = { repository: { full_name: string; fork: boolean; private: boolean } };
type Page = { total_count: number; items: Hit[] };

let lastSearch = 0;
let calls = 0;
async function search(q: string, page: number): Promise<Page> {
  for (let attempt = 1; ; attempt++) {
    await Bun.sleep(Math.max(0, lastSearch + SEARCH_GAP_MS - Date.now()));
    lastSearch = Date.now();
    calls++;
    const r = await $`gh api -X GET search/code -f q=${q} -F per_page=100 -F page=${page}`.nothrow().quiet();
    if (r.exitCode === 0) return r.json() as Page;
    const why = r.stderr.toString().trim();
    if (attempt >= 6 || !/rate limit|abuse|HTTP 50\d|timeout/i.test(why)) throw new Error(`search ${q} page ${page}: ${why}`);
    console.log(`waiting ${attempt} min: ${why}`);
    await Bun.sleep(attempt * 60_000);
  }
}

const found = new Set<string>();
const forks = new Set<string>();
function take(page: Page) {
  for (const { repository: r } of page.items) {
    if (r.private) continue;
    (r.fork ? forks : found).add(r.full_name);
  }
}

async function walk(low: number, high: number) {
  const q = `${TERM} size:${low}..${high}`;
  const first = await search(q, 1);
  if (first.total_count > 1000 && low < high) {
    const mid = Math.floor((low + high) / 2);
    await walk(low, mid);
    await walk(mid + 1, high);
    return;
  }
  take(first);
  const pages = Math.min(10, Math.ceil(first.total_count / 100));
  for (let p = 2; p <= pages; p++) take(await search(q, p));
  console.log(`size ${low}..${high}: ${first.total_count} files, ${found.size} repositories so far, ${calls} calls`);
}

await walk(0, MAX_SIZE);

const { entries } = (await Bun.file(`${repo}data/entries.json`).json()) as { entries: { repo: string }[] };
const listed = new Set(entries.map((e) => e.repo.toLowerCase()));
listed.add("olragon/awesome-blood");
const unread = [...found].filter((name) => !listed.has(name.toLowerCase())).sort();

// Stars, description and last push, 50 repositories per GraphQL call.
type Node = { nameWithOwner: string; description: string | null; stargazerCount: number; pushedAt: string | null; isFork: boolean; isPrivate: boolean } | null;
const nodes: NonNullable<Node>[] = [];
for (let i = 0; i < unread.length; i += 50) {
  const fields = unread.slice(i, i + 50).map((full, j) => {
    const [owner, name] = full.split("/");
    return `r${j}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { nameWithOwner description stargazerCount pushedAt isFork isPrivate }`;
  });
  // A repository deleted since the search makes gh exit 1 while the rest of the answer is there.
  const r = await $`gh api graphql -f query=${`{ ${fields.join(" ")} }`}`.nothrow().quiet();
  const reply = JSON.parse(r.stdout.toString() || "{}") as { data?: Record<string, Node> };
  if (!reply.data) throw new Error(`graphql: ${r.stderr.toString().trim()}`);
  nodes.push(...Object.values(reply.data).filter((n): n is NonNullable<Node> => n !== null));
  await Bun.sleep(1_000);
}

const oneLine = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim();
  const chars = [...flat];
  return chars.length <= 200 ? flat : chars.slice(0, 199).join("").trimEnd() + "…";
};
const repos = nodes
  .filter((n) => !n.isFork && !n.isPrivate && !listed.has(n.nameWithOwner.toLowerCase()))
  .sort((a, b) => b.stargazerCount - a.stargazerCount || a.nameWithOwner.localeCompare(b.nameWithOwner))
  .slice(0, KEEP)
  .map((n) => ({ repo: n.nameWithOwner, stars: n.stargazerCount, pushed: n.pushedAt?.slice(0, 10) ?? "", desc: oneLine(n.description ?? "") }));

await Bun.write(OUT, JSON.stringify({ scanned: new Date().toISOString().slice(0, 10), repos }, null, 1) + "\n");
console.log(`scan.json: ${repos.length} of ${unread.length} unread repositories; ${forks.size} forks dropped; ${calls} search calls`);
