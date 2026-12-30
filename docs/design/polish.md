# Polish, /how and media: design spec

2026-12-30. Extends `brief.md` (tokens, type and copy rules unchanged). Tim: "reveal site architect and framework", "some
trendy gentle, very detailed polish effect", "highlight each project with media".

## 1. /how: how this site works
The page is a working diagram, not an essay. One column, left aligned, max 68ch for prose, the diagram may go wider (1040px).

```
| HOW          (h1, Big Shoulders 900, plasma)                                       |
| One Blood binary serves every page you see here, and reads the machine it runs on.|
|                                                                                    |
| [diagram, SVG drawn server-side, arterial lines on ground, labels in Atkinson]    |
|   you --https--> edge --http--> [ awesome-blood  3.3 MB ]--reads--> /proc, /sys   |
|                                  |   |  every 30 s --> vApp Analytics (read key)    |
|   page <---- SSE 1/s ------------+   +--reads--> entries.json, media/              |
|   island.wasm 41 KB br  (draws the traces)                                         |
|   once a day: media job --> our own headless browser engine --> screenshots       |
|                                                                                    |
| ## The numbers, live        (readouts, Atkinson Mono, update over the same SSE)    |
| Binary 3.3 MB  Island 112 KB / 41 KB br  JS on this page 6.9 KB br  This page 14 KB|
| Resident memory 12.6 MB  Requests since start 1,204  Up 2 h  Blood 0.0.26          |
|                                                                                    |
| ## The pieces   (a definition list, term in plasma 700, what it does in one line)  |
| Blood ... blood-web (tier 0 / 1 / 2 explained in one sentence each) ... the island |
| ... SSE ... /proc readers ... vApp Analytics ... the media job ... Debian 13 VM    |
|                                                                                    |
| ## What it does not use   (short list: no Node, no npm, no framework JS, no         |
| database, no CDN for HTML, no cookies)                                             |
| Source on GitHub (link)                                                            |
```
- Every figure is read by the server at run time (binary and wasm file sizes from disk, page bytes from the render,
  resident memory from /proc/self/status, a request counter). Never typed in.
- Diagram: one SVG, 1px arterial strokes, 4px venous nodes; the SSE line carries a small pulse that moves along it once a
  second (the same clock as the samples). No other animation on the page.
- Public names only: Blood, blood-web, vApp Analytics, Debian, "our own headless browser engine (Zig on V8)". No host,
  IP, provider, hypervisor or internal system name.
- Linked from the home strip ("How this site works") and the footer.

### The screenshot engine (copy for /how, "The pieces"; Tim 2026-12-30: "funny reframe ... we are in losing combat mode with blood's browser with our own v8+zig")

Term: **Screenshots**

Body:
Once a day, a small job visits every project's website and its post on X and takes a picture. It does that with our own
headless browser engine, written in Zig on V8. We are currently losing a fight with [Blood Browser](https://bloodbrowser.context.dev),
a whole browser written in Blood, and we would like to be honest about the score:

| Round | Blood Browser | Ours |
|---|---:|---:|
| Start the program | 22 ms | 81 ms |
| First tab ready | 1 ms | 42 ms |
| Web platform test files passed | 1,026 | 712 |
| Program size | 27 MB | about 70 MB |
| Memory on a busy shop page | 315 MB | 78 MB |

Measured 28 Dec 2026, both engines on the same machine, the same pages. We win the memory round and we tell ourselves that
memory is the round that counts. Blood Browser has not been told this. Rematch pending.

## 2. Polish: one moment, many small finishes
**The moment** (home, on first load only, once per session via sessionStorage-free CSS: `@starting-style` + a 900 ms
stroke-dashoffset draw): the ECG line draws itself from left to right; when it reaches the right edge a 6px arterial
dot appears at the newest sample and from then on breathes (scale 1 to 1.35, opacity 1 to 0.6, 1.2 s, ease-in-out) on
each new sample. Nothing else animates on load.

**Details** (quiet, all of them):
- **Capillary hover** on an entry: a 1px arterial line grows under the row from the left edge to the full width
  (transform: scaleX, 260 ms, cubic-bezier(.2,.7,.2,1)); the name link's underline thickens 1 to 2px. Same on
  :focus-visible within the row.
- **View transitions** between /, /vitals and /how (`@view-transition { navigation: auto; }`): the wordmark / h1 morph
  (view-transition-name: page-title), the ECG strip stays put (view-transition-name: pulse), the rest cross-fades 180 ms.
- **Paper grain**: an inline SVG feTurbulence noise as a fixed background layer at 3 % opacity on the ground, so the
  near-black has tooth. Under 2 KB, no image request.
- **Typography**: `text-wrap: balance` on headings, `pretty` on descriptions; `font-variant-numeric: tabular-nums` on
  every live number; `hanging-punctuation: first`; `font-optical-sizing: auto`; digits never jump while updating.
- **Live numbers** tick with a 160 ms opacity dip (1 to .55 to 1) only when the value changes, not every second.
- **Focus**: a 2px venous halo + 1px arterial ring, offset 3px, radius 3px.
- **Section rail**: the current section's name turns plasma and gets a 2px arterial tick on its left (IntersectionObserver
  in the island, or :target fallback without JS).
- **Selection** colour: arterial at 35 % on plasma text.
- **Scrollbar**: thin, venous thumb on ground (`scrollbar-color`).
- `prefers-reduced-motion: reduce`: no draw-in, no breathing dot, no capillary animation (the line just shows), no view
  transition animation, numbers do not dip. Everything still works.

## 3. Media per project
Data per entry (from the media manifest): `thumb` (WebP 192x120, 2x of 96x60), `slides` (up to 6 images or GIFs as
WebP, 1280 max width, plus their alt text from the README), `video` (mp4/webm URL kept on our host, poster WebP),
`shot_site` (website screenshot 1280x800 WebP + 2x), `shot_x` (X post screenshot, cropped to the post card).

**Row** (home):
```
| [thumb 96x60] name [globe][gh][x]                                    |
|               description                                            |
|               owner   3 images  video  site shot  post shot (dim)    |
```
- Thumb: 1px venous border, radius 2px, `loading=lazy`, `decoding=async`, fixed size (no layout shift). The thumb is a
  button that opens the viewer at slide 1. No thumb: a 96x60 venous box with the project's first letter in Big Shoulders
  (so rows still align); never a broken image.
- New X icon (same 16px dim style) links the announcement post when `x` is set.
- The small media line says what the viewer holds, in plain words, only when there is media.

**Viewer**: a native `<dialog>` (works without the island: each slide is a `:target` anchor with prev/next links; with the
island: arrow keys, swipe, Esc, focus kept inside, focus returns to the thumb on close).
```
| name                                                    1 / 5    Close |
| [ slide: image / video / screenshot, contain-fit, ground behind ]      |
| caption: alt text or "Website, 30 Dec" / "Post on X, 23 Dec"           |
| [o o o o o]  (dots: 8px venous, current arterial)                      |
| Open website  Open on GitHub  Open the post                            |
```
- Video: `muted playsinline loop preload=none`, poster shown, plays when its slide is shown, pauses when left.
- Slide change: 220 ms cross-fade + 12px slide in the direction of travel; reduced motion: instant.
- Order: video first if any, then README images, then website screenshot, then the post screenshot.
