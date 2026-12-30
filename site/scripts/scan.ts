#!/usr/bin/env bun
// Finds public repositories matching `scan.query` of site.json whose files are at least a fifth the
// language of `share.ext`, and
// writes site/data/scan.json, the data of the /scan page. It runs at build time on the maintainer's machine through `gh` (code search
// needs a signed-in user); it never reads or writes a token itself.
//   bun site/scripts/scan.ts            search again (about 40 minutes), then measure
//   bun site/scripts/scan.ts --cached   measure the last search's repositories again
//
// Code search returns at most 1,000 hits per query, so the file-size range is split in halves until
// each part fits.
import { $ } from "bun";

const repo = new URL("../..", import.meta.url).pathname;
const OUT = `${repo}site/data/scan.json`;
const site = (await Bun.file(`${repo}site.json`).json()) as { source: string; scan?: { query: string }; share?: { ext: string[] } };
if (!site.scan) throw new Error("site.json has no scan: this list has no /scan page");
const TERM = site.scan.query;
const EXT = site.share?.ext ?? [];
const KEEP = 300;
const FLOOR = 200; // the language's bytes over all file bytes, in tenths of a percent
const CANDIDATES = `${repo}site/dist/scan-candidates.json`;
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

if (process.argv.includes("--cached")) {
  for (const name of (await Bun.file(CANDIDATES).json()) as string[]) found.add(name);
} else {
  await walk(0, MAX_SIZE);
  await Bun.write(CANDIDATES, JSON.stringify([...found]));
}

const { entries } = (await Bun.file(`${repo}data/entries.json`).json()) as { entries: { repo: string }[] };
const listed = new Set(entries.map((e) => e.repo.toLowerCase()));
listed.add(site.source.toLowerCase());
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
// The share of a repository's file bytes that are in files ending with `share.ext`, as the signals
// job counts it (GitHub's language statistics do not know every language). null when the repository has no readable tree.
type Tree = { tree: { type: string; path: string; size?: number }[] };
async function bloodPermille(full: string): Promise<number | null> {
  for (let attempt = 1; ; attempt++) {
    const r = await $`gh api ${`repos/${full}/git/trees/HEAD?recursive=1`}`.nothrow().quiet();
    if (r.exitCode === 0) {
      let blood = 0;
      let all = 0;
      for (const node of (r.json() as Tree).tree) {
        if (node.type !== "blob") continue;
        all += node.size ?? 0;
        if (EXT.some((e) => node.path.endsWith(e))) blood += node.size ?? 0;
      }
      return all === 0 ? 0 : Math.floor((blood * 1000) / all);
    }
    const why = r.stderr.toString().trim();
    if (/HTTP (404|409|422|451)|access blocked/i.test(why)) return null;
    if (attempt >= 6) throw new Error(`tree ${full}: ${why}`);
    console.log(`tree ${full}, waiting ${attempt} min: ${why}`);
    await Bun.sleep(attempt * 60_000);
  }
}

const candidates = nodes
  .filter((n) => !n.isFork && !n.isPrivate && !listed.has(n.nameWithOwner.toLowerCase()))
  .sort((a, b) => b.stargazerCount - a.stargazerCount || a.nameWithOwner.localeCompare(b.nameWithOwner));

// Most stars first, eight at a time, until enough pass the floor.
const repos: { repo: string; stars: number; pushed: string; blood_permille: number; desc: string }[] = [];
let measured = 0;
for (let i = 0; i < candidates.length && repos.length < KEEP; i += 8) {
  const batch = candidates.slice(i, i + 8);
  const shares = await Promise.all(batch.map((n) => bloodPermille(n.nameWithOwner)));
  measured += batch.length;
  batch.forEach((n, j) => {
    const share = shares[j];
    if (share === null || (EXT.length > 0 && share < FLOOR) || repos.length >= KEEP) return;
    repos.push({ repo: n.nameWithOwner, stars: n.stargazerCount, pushed: n.pushedAt?.slice(0, 10) ?? "", blood_permille: share, desc: oneLine(n.description ?? "") });
  });
  if (i % 200 === 0) console.log(`measured ${measured}, kept ${repos.length}`);
}

await Bun.write(OUT, JSON.stringify({ scanned: new Date().toISOString().slice(0, 10), repos }, null, 1) + "\n");
console.log(`scan.json: ${repos.length} kept of ${measured} measured, ${unread.length} unread repositories; ${forks.size} forks dropped; ${calls} search calls`);
