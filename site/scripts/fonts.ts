#!/usr/bin/env bun
// Fetches the list's font sheet once, so the pages can carry it and a slow font host never blanks them.
//   bun scripts/fonts.ts [site.json] [out]     default: ../site.json dist/fonts.css
// A failed fetch keeps the file that is there. Without one the server links the sheet instead.
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const config = process.argv[2] ?? "../site.json";
const out = process.argv[3] ?? "dist/fonts.css";
const { fonts } = await Bun.file(config).json();

// The same address as siteconf.fonts_url. The server inlines the file only when its first line names
// exactly that address, so a sheet of other fonts, or a drift between the two, falls back to the link.
const family = (name: string, weights: string) => `family=${name.replaceAll(" ", "+")}:wght@${weights}`;
const url = `https://fonts.vappcdn.com/css2?${family(fonts.display, "700;900")}&${family(fonts.body, "400;700")}&${family(fonts.mono, "400;700")}&display=swap`;

// A current browser gets woff2 files split by unicode-range.
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

try {
  const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const css = (await res.text())
    .replace(/@font-face\s*\{[^}]*\}/g, (face) =>
      /font-display\s*:/.test(face)
        ? face.replace(/font-display\s*:[^;}]*/, "font-display: swap")
        : face.replace("{", "{\n  font-display: swap;"),
    )
    // The sheet names files from the font host's root; in a page they would resolve against the site.
    .replace(/url\((['"]?)\/(?!\/)/g, `url($1${new URL(url).origin}/`);
  // It goes into a <style> element, and the CSP loads fonts from the CDN only.
  if (!css.includes("@font-face") || css.includes("<")) throw new Error("not a font sheet");
  const foreign = [...css.matchAll(/url\(\s*['"]?([^'")]+)/g)].find((m) => !/^https:\/\/[a-z0-9.-]*\.vappcdn\.com\//.test(m[1]));
  if (foreign) throw new Error(`a font outside the CDN: ${foreign[1]}`);
  mkdirSync(dirname(out), { recursive: true });
  await Bun.write(out, `/* ${url} */\n${css}`);
} catch (error) {
  console.log(`fonts: ${(error as Error).message}; ${existsSync(out) ? `kept ${out}` : "no sheet, the pages will link it"}`);
}
