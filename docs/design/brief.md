# awesome-blood.olragon.com: design brief

2026-12-30. Reference shots of blood-lang.org: `ref-blood-lang-top.png`, `ref-blood-lang-phone.png` (theme source; do not copy).

## Subject, audience, job
- **Subject:** a list of projects written in Blood or made for it, served by a Blood binary on a tiny VM that shows its own vitals.
- **Audience:** developers who just heard of Blood and want to see what exists, and what a Blood server costs to run.
- **Job:** find a project fast (name, what it does, site, repo); second, watch the machine breathe.

## Direction
Theme of blood-lang.org (dark, blood red, ink) without its layout, art, fonts or copy. Our angle is **clinical**: a vitals
monitor and a sample register. The memorable thing is one live trace: the VM's CPU drawn as an ECG line, across the
top of the home page and large on /vitals. Everything else is quiet.

What we do NOT take from blood-lang.org: Open Mono / Anton, the red ink-stamp highlight boxes, the hatched benchmark
bars, the drop logo, the tab boxes, its copy.

## Tokens
| Name | Hex | Use | On ground |
|---|---|---|---|
| ground (dried blood) | #140b0c | page | |
| plasma | #f2e8e3 | body text, headings | 16.1:1 |
| arterial | #ef3b4f | links, the trace, the wordmark | 5.0:1 |
| serum | #d9b98a | second data series (memory, rx), numbers that are not CPU | 10.4:1 |
| dim | #a8928d | secondary text (descriptions' owner, units) | 6.6:1 |
| venous | #6b1a26 | rules, gauge tracks, focus ring halo (never text) | 1.7:1 |

- Type: **Big Shoulders Display** 900 for the wordmark and h1 only (condensed, industrial); 700 for h2.
  **Atkinson Hyperlegible Next** 400/700 for everything else; **Atkinson Hyperlegible Mono** for live numbers only
  (so digits do not jump). Fonts from fonts.vappcdn.com (css2 API; no Google Fonts).
- Scale (1.25): 14 / 16 (body, line-height 1.55) / 20 / 25 / 31 / 39; wordmark clamp(56px, 11vw, 132px), tracking -0.01em.
- Measure: body text max 68ch. Left aligned everywhere; nothing centered except nothing.
- Radius: 0 on rules and traces, 3px on the focus ring only. No cards, no shadows, no gradients.
- Motion: only the trace moves (one point per second, scrolls left). `prefers-reduced-motion`: the trace redraws
  without the scroll easing. No entrance animations.

## Layout
Home `/`:
```
| [ECG trace of CPU, full width, 56px tall, arterial line on ground]                 |
| cpu 4%  memory 61 MB  up 3 d   -- watch the vitals (link to /vitals)              |
|                                                                                    |
| AWESOME BLOOD            (wordmark, arterial, Big Shoulders 900)                   |
| Projects written in Blood, or made for it. 37 so far.                              |
|                                                                                    |
| rail (desktop >= 960px, sticky)  | ## Language                                     |
|  Language        1               | blood   [globe][gh]                              |
|  Learn           3               |   A stupidly fast language ... (plasma)          |
|  Editor support  6               |   anomalyco (dim)                                |
|  ...                             | ---------------- venous hairline --------------  |
```
- Each entry: name as the link (arterial, 700), then the website and GitHub icons (16px, dim, arterial on hover/focus),
  then the description on its own line, then the owner (`anomalyco`, `context-dot-dev`…) in dim. Section intro under h2.
- Phone (390px): rail becomes nothing (sections follow each other); the trace stays, 40px tall.

Vitals `/vitals`:
```
| VITALS  (h1)   The machine serving this site, read every second.                  |
| [CPU trace, large, 200px, per-core thin lines in venous behind the total]          |
| cpu 4.1%  load 0.02 0.05 0.01  cores 1                                             |
|                                                                                    |
| Memory  [bar: used serum / cache dim / free venous]  61 / 984 MB   swap 0 / 0       |
| Disk    [bar]  1.9 / 9.8 GB      reads 0 kB/s  writes 12 kB/s (two small traces)   |
| Network [rx serum trace / tx arterial trace]  rx 1.2 kB/s  tx 3.4 kB/s             |
| Processes 41   TCP open 3   Uptime 3 d 4 h   Kernel 6.12   Blood binary 1.9 MB     |
|                                                                                    |
| ## Visitors   (vApp Analytics, hidden until the read key exists)                   |
| now 2   today 41   7 days 310   30 days 1.2k   [30 bars per day]                    |
| top pages | referrers | countries  (three short lists, 5 rows each)                 |
```
- No raw IP, hostname or internal names on the page. Kernel version and sizes are fine.
- Readouts: label in Atkinson Next dim, sentence case; number in Atkinson Mono plasma (CPU number arterial).

## Copy rules
Sentence case, no all-caps labels except the two display words (wordmark, VITALS), no eyebrows, no "→" on links,
no middle-dot meta strings. The footer: "Source on GitHub", "Add a project" (contributing.md), "CC0", privacy line:
"Page views are counted with vApp Analytics and Google Analytics."
