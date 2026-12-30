#!/usr/bin/env bun
/** Draws a model with the circulation over it, front and side, so node positions can be checked by eye.
 *  bun scripts/body-draw.ts [fine|coarse] out.svg */
const [level = "coarse", out = "body.svg"] = Bun.argv.slice(2);
const root = new URL("../public/body/", import.meta.url);
const data = new DataView(await Bun.file(new URL(`body-${level}.bmesh`, root)).arrayBuffer());
const flow = await Bun.file(new URL("flow.json", root)).json();

// The layout is written at the top of scene/bmesh.blood.
let at = 8;
const u8 = () => data.getUint8(at++);
const u16 = () => ((at += 2), data.getUint16(at - 2, true));
const u32 = () => ((at += 4), data.getUint32(at - 4, true));
const f32 = () => ((at += 4), data.getFloat32(at - 4, true));
const name = () => { const n = u16(); at += n; return new TextDecoder().decode(new Uint8Array(data.buffer, at - n, n)); };
const layers = u32(), meshCount = u32();
for (let i = 0; i < layers; i++) { u8(); u8(); name(); }
const parts = Array.from({ length: meshCount }, () => {
  name(); u8(); u8();
  const rgb = u32();
  const lo = [f32(), f32(), f32()], hi = [f32(), f32(), f32()];
  return { rgb, lo, hi, verts: u32(), indices: u32() };
});
const tris: { p: number[][]; rgb: number }[] = [];
for (const m of parts) {
  const pos = Array.from({ length: m.verts }, () => [0, 1, 2].map((k) => m.lo[k] + (u16() / 65535) * (m.hi[k] - m.lo[k])));
  at += m.verts * 2;
  const idx = Array.from({ length: m.indices }, u32);
  for (let i = 0; i < idx.length; i += 3) tris.push({ p: [pos[idx[i]], pos[idx[i + 1]], pos[idx[i + 2]]], rgb: m.rgb });
}

const all = tris.flatMap((t) => t.p);
const range = (k: number) => all.reduce(([a, b], p) => [Math.min(a, p[k]), Math.max(b, p[k])], [Infinity, -Infinity]);
const [x0, x1] = range(0), [y0, y1] = range(1), [z0, z1] = range(2);
const H = 1400, s = (H - 40) / (z1 - z0);
const front = { w: (x1 - x0) * s + 40, u: (p: number[]) => (p[0] - x0) * s + 20, d: (p: number[]) => p[1] };
const side = { w: (y1 - y0) * s + 40, u: (p: number[]) => (p[1] - y0) * s + 20, d: (p: number[]) => -p[0] };
const v = (p: number[]) => (z1 - p[2]) * s + 20;
const hex = (rgb: number, k: number) => "#" + [16, 8, 0].map((sh) => Math.round(((rgb >> sh) & 255) * k).toString(16).padStart(2, "0")).join("");

function view(o: typeof front): string {
  const mid = (t: (typeof tris)[number]) => t.p.reduce((a, p) => a + o.d(p), 0);
  let svg = "";
  for (const t of [...tris].sort((a, b) => mid(b) - mid(a))) {
    const [a, b, c] = t.p;
    const e = [0, 1, 2].map((k) => b[k] - a[k]), f = [0, 1, 2].map((k) => c[k] - a[k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const light = 0.35 + 0.65 * Math.abs(n[o === front ? 1 : 0]) / (Math.hypot(...n) || 1);
    svg += `<path d="M${t.p.map((p) => `${o.u(p).toFixed(1)} ${v(p).toFixed(1)}`).join("L")}Z" fill="${hex(t.rgb, light)}" fill-opacity="0.35"/>`;
  }
  const node = new Map<number, any>(flow.nodes.map((n: any) => [n.id, n]));
  const stroke: Record<string, string> = { Artery: "#ff4b5f", Vein: "#8fa8ff", Pulmonary: "#ffd166" };
  for (const e of flow.edges) {
    const a = node.get(e.a).p, b = node.get(e.b).p;
    svg += `<line x1="${o.u(a)}" y1="${v(a)}" x2="${o.u(b)}" y2="${v(b)}" stroke="${stroke[e.kind]}" stroke-width="${Math.max(1.5, e.r_mm / 4)}"/>`;
  }
  for (const n of node.values())
    svg += `<circle cx="${o.u(n.p)}" cy="${v(n.p)}" r="${n.kind === "Joint" ? 2.5 : 6}" fill="#fff"><title>${n.name}</title></circle>`;
  return svg;
}

const width = front.w + side.w;
await Bun.write(out, `<svg xmlns="http://www.w3.org/2000/svg" width="${width.toFixed(0)}" height="${H}" viewBox="0 0 ${width.toFixed(0)} ${H}"><rect width="100%" height="100%" fill="#140b0c"/>${view(front)}<g transform="translate(${front.w},0)">${view(side)}</g></svg>`);
console.log(`${out}: ${tris.length} triangles, ${flow.nodes.length} nodes, ${flow.edges.length} edges, height ${(z1 - z0).toFixed(0)} mm`);
