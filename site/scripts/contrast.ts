#!/usr/bin/env bun
// Fails when a text colour of site.json cannot be read on its ground (under 4.5:1). The build runs it.
//   bun site/scripts/contrast.ts [site.json]
const path = Bun.argv[2] ?? new URL("../../site.json", import.meta.url).pathname;
const { palette } = (await Bun.file(path).json()) as { palette: Record<string, string> };

type RGB = number[];
const rgb = (hex: string): RGB => {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? "")) throw new Error(`${path}: "${hex}" is not #rrggbb`);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
};
const luminance = (c: RGB) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: RGB, b: RGB) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** color-mix(in srgb, a share, b), as site.css dims a quiet row. */
const mix = (a: RGB, share: number, b: RGB) => a.map((v, i) => v * share + b[i] * (1 - share));

const ground = rgb(palette.ground);
const texts: [string, RGB][] = [
  ...["text", "accent", "warm", "dim"].map((role): [string, RGB] => [role, rgb(palette[role])]),
  ["quiet description", mix(rgb(palette.dim), 0.85, rgb(palette.text))],
  ["quiet name", mix(rgb(palette.accent), 0.45, rgb(palette.dim))],
];
let fails = 0;
for (const [role, colour] of texts) {
  const r = ratio(colour, ground);
  if (r < 4.5) fails++;
  console.log(`${r < 4.5 ? "FAIL" : "ok  "} ${role} on ground ${r.toFixed(1)}:1`);
}
console.log(`contrast: ${fails} fail(s) in ${path}`);
process.exit(fails ? 1 : 0);
