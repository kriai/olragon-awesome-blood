# Template: any awesome list, this site

**Date:** 2026-12-30 · Opus design; implement after units S, F, C, T and media are merged.

## What is Blood-specific today
Name and tagline, the domain, the GitHub source link, the palette (ground/plasma/arterial/serum/dim/venous), the display
face (Big Shoulders), the hero instrument (the live CPU trace and /vitals), the /how copy, GA4 and vApp ids, the
"Blood share" signal (`.blood` bytes), the scan query (`filename:package.blood`), the "Suggest it" issue target.

## The cut
Everything above moves into one file, `site.json`, read once at start (and by the build scripts). Nothing else in the
code names Blood. Shape:

```json
{
  "name": "Awesome Blood", "domain": "awesome-blood.olragon.com",
  "tagline": "Projects written in Blood, or made for it.",
  "source": "olragon/awesome-blood",
  "palette": {"ground": "#140b0c", "text": "#f2e8e3", "accent": "#ef3b4f", "warm": "#d9b98a", "dim": "#a8928d", "rule": "#6b1a26"},
  "fonts": {"display": "Big Shoulders Display", "body": "Atkinson Hyperlegible Next", "mono": "Atkinson Hyperlegible Mono"},
  "instrument": "vitals",
  "share": {"label": "Blood", "ext": [".blood"]},
  "scan": {"query": "filename:package.blood"},
  "analytics": {"ga4": "G-3WS9YQMSPQ", "vapp": "awesome-blood"}
}
```

- `instrument`: `"vitals"` (today) or `"none"` (a calm hero with the count only). One value, not a plugin system.
- `share`: omitted means no share signal on rows. `scan` omitted means no /scan page.
- The palette becomes CSS custom properties written into the page head from site.json; site.css uses only the variables.
  The contrast check runs on the configured palette at build time and fails the build under 4.5:1 for text roles.
- /how keeps its structure; its words about Blood become values (`name`, `share.label`) or stay in a per-site
  `how.md` rendered at build time.

## Proof
A second list built from the same code with a different `site.json` and `entries.json`: `site/testdata/second/`, about
10 entries, `instrument: "none"`, a light palette. `scripts/check-local.sh second` renders it and screenshots it. It
is not deployed: a second public site is Tim's call (domain, VM).

## Not now
A generator CLI, themes beyond the palette, multi-language. Wait until a second real list asks for them.
