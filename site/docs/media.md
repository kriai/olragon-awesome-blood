# Media

The media job (`awesome_blood.media`) fills one folder; the server reads it and serves it under `/media/`.

```
awesome-blood-media --data ../data/entries.json --out ../data/media \
  [--shooter cdp --cdp http://127.0.0.1:9222/json/version] [--only <part of a key>]
awesome-blood --media-dir <folder>      # default <root>/data/media
```

`--cdp` takes the `/json/version` address of any engine that speaks the Chrome DevTools Protocol, or its
`ws://` address. The default shooter is `none`: screenshots of earlier runs are kept.

## manifest.json

```json
{ "entries": [ {
  "key": "owner/repo",                  // owner/repo/path for an entry that is a folder
  "thumb": "owner--repo/thumb-<hash>.webp",
  "slides": [ { "file": "...", "alt": "README alt text", "link": "YouTube address, for a still", "w": 1280, "h": 800 } ],
  "video": { "file": "...mp4|webm", "poster": "..." },
  "shot_site": { "file": "...", "file2x": "...", "taken": "2026-12-30" },
  "shot_x": { "file": "...", "taken": "2026-12-30" },
  "card": "..."
} ] }
```

(The comments are not part of the file.) Everything but `key` may be missing. File paths are
`<folder>/<name>`, letters, digits, `.`, `_` and `-` only; the server serves `.webp .jpg .png .gif .mp4
.webm` and nothing else. A name carries a hash of its content, so it is cached forever. The manifest is
replaced in one move after every entry, and the server notices within a second.

## What the job does

- One request a second to a host, as `<short name>-media/1 (+https://<domain>/how)`.
- README pictures and videos; badges, SVG files and pictures under 200 by 100 are left out. Images up to
  5 MB, videos up to 20 MB, six pictures an entry.
- Slides are the README's pictures, then the posters of its videos, then a still of each YouTube video it
  links (the slide links to the video). The screenshots follow, and GitHub's social card of the repository
  (`opengraph.githubassets.com`) is the last slide of every entry; a folder uses its repository's card.
- The thumbnail is the first there is: a README picture, the site shot, the post shot, the social card.
- Pictures are at most 1280 wide, saved as lossless WebP or JPEG, whichever is smaller. Animated GIFs are
  kept as they are. No frame is taken from a video, so its poster is the first README picture, if any.
- A post on X is pictured from X's public embed of it (x.com itself answers a headless browser with an
  error).
- What could not be fetched this time keeps what the last run made.
