# Beat the field: signals, find, change, tasks, template

**Date:** 2026-12-30 · source study: olragon `docs/research/261230-awesome-sites-analysis.md`
Opus designed this; Sonnet agents implement it in parallel, one git worktree each, then Opus merges.

## The shared contract (already in `site/model/model.blood`)
`Signal`, `StarPoint`, `StarHistory`, `Signals` = the shape of `data/signals.json`. Join key is `repo` ("owner/name").
A path entry (`repo` + `path`) shares the repo's signal. A fixture lives at `site/testdata/signals.json` (unit S writes
it first, within its first commit; until then the others write their own minimal fixture in their tests).

Facts the design rests on (checked 2026-12-30):
- GitHub's language stats do not know Blood (anomalyco/blood shows only C, Shell...). So the Blood share comes from
  `GET /repos/{o}/{r}/git/trees/HEAD?recursive=1`: sum of `size` of blobs ending `.blood` over all blob sizes, permille.
- Unauthenticated REST is 60 requests/hour. Two calls per repo (repo + tree), sent with `If-None-Match` (a 304 costs no
  quota), paced at one call per 65 s: a full pass of ~70 repos is ~2.5 h, fine for a daily job. An optional token from the
  environment (`GITHUB_TOKEN`) removes the pacing; it is never written to disk, logs or the release.
- Code search needs auth: `filename:package.blood` finds 25,056 files. So the scan runs at build time on the
  maintainer's machine through `gh`, and ships as `data/scan.json`.

## Units (one agent each, own worktree and branch)

**S, signals** (branch `feat/signals`, owns `site/signals/`, `site/scripts/signals-local.sh`, `site/testdata/signals.json`)
- Member `signals`: pure parts (decode repo JSON, decode tree JSON → permille, merge today's stars into history keeping
  30 days, encode) with tests; an IO part over `std` http with ETag cache in `data/signals-etags.json`, pacing, and a
  `run` entry `awesome_blood.signals` writing `data/signals.json` atomically (write temp, rename).
- `signals-local.sh` runs the job on the Mac with `GITHUB_TOKEN=$(gh auth token)` so deploys can ship a fresh file before
  the VPS has egress; output `site/data/signals.json` (git-ignored; deploy copies it).
- Report: repos read, calls made, 304s, wall time, peak RSS.

**F, find** (branch `feat/find`, owns `site/ui/find.blood`, `site/ui/signal_line.blood`, their tests)
- Query from the URL: `q` (words, case-insensitive, over name, repo, description, section title), `sort` (`ours` default,
  `stars`, `active` = pushed desc, `new` = created desc), `active=1` (pushed in the last 365 days), `archived=0`.
- Pure: filter + sort entries given `Signals`; with any filter or a non-default sort the page is one flat list (with the
  section name in the row's mono line), else today's sectioned list.
- Render: one `<form role="search" action="/" method="get">` with a labelled input (`/` focuses it: one keydown in the
  existing island or a tiny inline `accesskey`; no hand-written JS file), the sort and filter controls as plain links that
  keep the other params, a result count ("12 of 86"), an empty state that says what to change.
- Row signal line under the description, mono, dim: "1.2k stars, pushed 3 days ago, MIT, 91% Blood". Archived or quiet
  >365 days: the row is dimmed (colour mix, not opacity) and says "archived" / "quiet since Mar 2026".
- Wire it into the home page with the smallest edit possible.

**C, change + machines** (branch `feat/change`, owns `site/feeds/`, `site/scripts/changes.ts`)
- `scripts/changes.ts` (bun, build time): walks `git log -p --follow data/entries.json` and writes `site/data/changes.json`:
  `[{day, added:[{repo,path,name}], removed:[...]}]` newest first.
- Member `feeds`: pure renderers from entries + changes + signals: `/changes` page (dated groups; plus "archived since
  last check" from signals), `/feed.xml` (Atom, one entry per day of change, absolute URLs), `/index.json` (entries joined
  with signals, plus `checked`), `/llms.txt` (what the site is, sections with counts, links to index.json and the README).
- Hero line next to the count: "Checked today at 06:00 UTC" / "Checked 2 days ago" from `Signals.checked`; hidden when
  empty (no "not checked" note).
- Per-entry anchors: `id="owner-repo"` (+ `-path` slug for path entries), a small `#` link on hover/focus.
- Routes, `<link rel="alternate" type="application/atom+xml">` in the head.

**T, tasks + trending + scan** (branch `feat/discover`, owns `site/discover/`, `data/tasks.json`, `site/scripts/scan.ts`)
- `data/tasks.json`: 6 to 8 hand-written tasks a reader has, each `{id, label, entries:[repo or repo/path]}`, chosen by
  reading the 86 entries (e.g. serve HTTP, build a desktop app, call an LLM, write a CLI, work with data, make a game,
  edit Blood code). Labels in sentence case, plain verbs. Shown as a row of links above the list; each opens `/?task=id`
  (F's filter learns `task` at merge; T exposes `task_entries(id)`).
- Trending: pure fn over `Signals.history`: top 5 by stars gained in the last 7 days (needs 2+ points; hidden otherwise).
  Rendered as a short list in the rail or under the hero.
- `scripts/scan.ts` (bun, build time, `gh api search/code q=filename:package.blood`, paged, polite): unique repos, minus
  those in entries.json, forks dropped, then `gh api repos/..` for stars/description/pushed; keep the top 300 by stars;
  write `site/data/scan.json` with `scanned` date. Page `/scan`: "Found by scan" with the date, each row name, stars,
  description, and a "Suggest it" link to a prefilled GitHub issue on olragon/awesome-blood. Marked as unread plainly,
  e.g. "We have not read these yet." Not linked from rows of the curated list; linked once from the rail/footer.

## Rules for every unit
- Work only in your worktree; commit there on your branch; do not touch the main checkout, do not deploy, do not push.
- Keep edits to shared files (`server/routes.blood`, `server/pages.blood`, `server/main.blood`, `public/site.css`,
  `workspace.blood`) to the smallest hook: one route line, one call, one CSS block at the end of the file under a
  `/* unit X */` comment. Another unit (media) is editing server files now; small hooks keep the merge easy.
- Design: `docs/design/brief.md` tokens and copy rules hold (sentence case, no eyebrows, no "→", no middle-dot strings,
  words in plasma/serum/arterial-ink, venous for rules only). No hand-written JS. Works without JS.
- Gates in your worktree: `blood check`, lint 0, `blood test` all pass, `scripts/check-local.sh`, contrast 0 fails,
  screenshots at 1440 and 390 of what you changed into `docs/design/shots/<unit>-*.png`.
- Report: files, gates with numbers, screenshot paths, anything you could not do and why.
