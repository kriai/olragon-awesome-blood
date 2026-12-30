#!/usr/bin/env bun
// Runs the four back ends in a real browser: SVG inline, the ASCII frame, and the Canvas 2D and
// WebGL2 command buffers through blood-web's own runners. Fails on any console error (a shader that
// does not compile, a bad buffer), on a blank canvas, and on a vessel or cell colour under 3:1 on the
// page's ground. Writes docs/design/shots/render-{1440,390}.png.
//   bun site/scripts/render-shots.ts
import { copyFileSync, mkdirSync } from "node:fs";

const site = `${import.meta.dir}/..`;
const out = `${site}/dist/render-demo`;
const shots = `${site}/../docs/design/shots`;
const GROUND = "#140b0c";
mkdirSync(out, { recursive: true });
mkdirSync(shots, { recursive: true });

const sh = (cmd: string[]) => {
  const r = Bun.spawnSync(cmd, { cwd: site, stdout: "inherit", stderr: "inherit" });
  if (r.exitCode !== 0) process.exit(r.exitCode ?? 1);
};
sh([`${process.env.HOME}/.blood/bin/blood`, "run", "--release", "render_demo.main", "--", out]);
for (const f of ["blood-canvas2d.js", "blood-gpu.js"]) copyFileSync(`${site}/.vendor/blood-web/js/${f}`, `${out}/${f}`);

// Lines and dots are graphics, so 3:1.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
let fails = 0;
for (const [name, hex] of [["artery", "#ef3b4f"], ["vein", "#9b6dd6"], ["rich cell", "#ff9a8f"], ["poor cell", "#c254a8"]]) {
  const ratio = (luminance(hex) + 0.05) / (luminance(GROUND) + 0.05);
  console.log(`${ratio >= 3 ? "ok" : "FAIL"} contrast ${name} ${hex} ${ratio.toFixed(1)}:1`);
  if (ratio < 3) fails++;
}

const svg = await Bun.file(`${out}/frame.svg`).text();
const text = await Bun.file(`${out}/frame.txt`).text();
const esc = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
await Bun.write(`${out}/index.html`, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,">
<title>Body renderer</title>
<style>
body{margin:0;padding:24px;background:${GROUND};color:#f2e8e3;font:14px/1.5 ui-sans-serif,system-ui}
main{display:flex;flex-wrap:wrap;gap:24px}
figure{margin:0;width:330px}
svg,canvas{display:block;width:330px;height:520px}
pre{margin:0;width:330px;height:520px;overflow:hidden;font:12px/14.4px ui-monospace,Menlo,monospace}
</style>
<main>
<figure>${svg}<figcaption>SVG</figcaption></figure>
<figure><canvas id="c2d"></canvas><figcaption>Canvas 2D</figcaption></figure>
<figure><canvas id="gl"></canvas><figcaption>WebGL2 (X-ray: no depth buffer)</figcaption></figure>
<figure><pre>${esc(text)}</pre><figcaption>ASCII</figcaption></figure>
</main>
<script>window.__errors=[];const e=console.error;console.error=(...a)=>{__errors.push(a.join(" "));e(...a)};addEventListener("error",(x)=>__errors.push(x.message));addEventListener("unhandledrejection",(x)=>__errors.push(String(x.reason)))</script>
<script type="module">
import { applyCanvas2d } from "./blood-canvas2d.js";
import { applyGpu } from "./blood-gpu.js";
const bytes = async (f) => new Uint8Array(await (await fetch(f)).arrayBuffer());
applyCanvas2d(document.getElementById("c2d"), await bytes("frame.bwc2"));
const gl = document.getElementById("gl");
applyGpu(gl, await bytes("upload.bwgl"));
applyGpu(gl, await bytes("frame.bwgl"));
// Read back in the same task as the draw, before the buffer is handed to the screen.
const painted = (canvas) => {
  const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext("2d");
  copy.drawImage(canvas, 0, 0);
  const d = copy.getImageData(0, 0, canvas.width, canvas.height).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
  return n;
};
window.__report = { canvas2d: painted(document.getElementById("c2d")), webgl2: painted(gl), errors: window.__errors };
</script>
`);

const server = Bun.serve({
  port: 0,
  fetch: (req) => {
    const name = new URL(req.url).pathname.slice(1) || "index.html";
    return /^[a-z0-9.-]+$/.test(name) ? new Response(Bun.file(`${out}/${name}`)) : new Response("", { status: 404 });
  },
});
for (const [w, h] of [["1440", "640"], ["390", "2320"]]) {
  const shot = Bun.spawn(["bun", `${site}/scripts/shot-cdp.ts`, `http://127.0.0.1:${server.port}/`, `${shots}/render-${w}.png`, "--w", w, "--h", h, "--eval", "JSON.stringify({...window.__report, width: document.documentElement.scrollWidth})"], { stdout: "pipe", stderr: "inherit" });
  const said = await new Response(shot.stdout).text();
  if ((await shot.exited) !== 0) fails++;
  const report = JSON.parse(said.split("\n")[0] || "{}");
  const ok = report.canvas2d > 1000 && report.webgl2 > 1000 && report.errors?.length === 0 && report.width <= Number(w);
  console.log(`${ok ? "ok" : "FAIL"} ${w} px: ${JSON.stringify(report)}`);
  if (!ok) fails++;
}
server.stop();
process.exit(fails ? 1 : 0);
