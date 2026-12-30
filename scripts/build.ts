#!/usr/bin/env bun
// Renders README.md from data/entries.json.
//   bun scripts/build.ts          write README.md
//   bun scripts/build.ts --check  fail if README.md is stale, a repo is gone, or a website is not 200
type Section = { id: string; title: string; intro: string };
type Entry = { section: string; repo: string; path?: string; name?: string; site?: string; desc: string };
const root = new URL("..", import.meta.url).pathname;
const data: { sections: Section[]; entries: Entry[] } = await Bun.file(root + "data/entries.json").json();

const icon = (href: string, img: string, alt: string) =>
  `<a href="${href}"><img src="assets/${img}" width="16" height="16" alt="${alt}"></a>`;
const name = (e: Entry) => e.name ?? e.repo.split("/")[1];
const ghUrl = (e: Entry) => `https://github.com/${e.repo}` + (e.path ? `/tree/HEAD/${e.path}` : "");
const anchor = (title: string) => title.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-");

function line(e: Entry): string {
  const gh = ghUrl(e);
  const icons = [e.site && icon(e.site, "globe.svg", "Website"), icon(gh, "github.svg", "GitHub")].filter(Boolean).join(" ");
  return `- [${name(e)}](${e.site ?? gh}) ${icons} - ${e.desc}`;
}

function render(): string {
  for (const e of data.entries)
    if (!data.sections.some((s) => s.id === e.section)) throw new Error(`${e.repo}: unknown section ${e.section}`);
  const used = data.sections.filter((s) => data.entries.some((e) => e.section === s.id));
  const out = [
    "# Awesome Blood [![Awesome](https://awesome.re/badge.svg)](https://awesome.re)",
    "",
    "> A curated list of projects for and in [Blood](https://blood-lang.org), the language from [Anomaly](https://github.com/anomalyco).",
    "",
    `Each entry links its name to the website (or the repo), then <img src="assets/globe.svg" width="12" height="12" alt="Website"> the website and <img src="assets/github.svg" width="12" height="12" alt="GitHub"> the repo.`,
    "",
    "## Contents",
    "",
    ...used.map((s) => `- [${s.title}](#${anchor(s.title)})`),
  ];
  for (const s of used) {
    out.push("", `## ${s.title}`, "");
    if (s.intro) out.push(s.intro, "");
    out.push(...data.entries.filter((e) => e.section === s.id).map(line));
  }
  out.push("", "## Contributing", "", "Read [contributing.md](contributing.md). Edit `data/entries.json`, then run `bun scripts/build.ts`.", "");
  return out.join("\n");
}

const readme = render();
if (!process.argv.includes("--check")) {
  await Bun.write(root + "README.md", readme);
  console.log(`README.md: ${data.entries.length} entries`);
} else {
  const fails: string[] = [];
  if ((await Bun.file(root + "README.md").text()) !== readme) fails.push("README.md is stale: run bun scripts/build.ts");
  await Promise.all(data.entries.map(async (e) => {
    const api = e.path ? `repos/${e.repo}/contents/${e.path}` : `repos/${e.repo}`;
    const gh = Bun.spawnSync(["gh", "api", api, "--silent"]);
    if (gh.exitCode !== 0) fails.push(`${e.repo}${e.path ? "/" + e.path : ""}: not found`);
    if (e.site) {
      const r = await fetch(e.site, { redirect: "follow", signal: AbortSignal.timeout(15000) }).catch(() => null);
      if (r?.status !== 200) fails.push(`${e.site}: ${r?.status ?? "no answer"}`);
    }
  }));
  if (fails.length) { console.error(fails.join("\n")); process.exit(1); }
  console.log(`ok: ${data.entries.length} entries, README fresh, every repo and site answers`);
}
