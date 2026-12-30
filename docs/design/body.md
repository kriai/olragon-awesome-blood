# Media to 100%, and the body in Blood

**Date:** 2026-12-30 · Opus design; Sonnet units implement, each in its own worktree.
Tim: "awesome-blood still missing many media? 100% have thumb, and other media" and "use blood itself, to build flexible
renderer (svg/canvas/webgl/ascii), to convert opensource 3d human anatomy, brain, heart, legs, blood run in vein, exchange
from heart to whole body, realtime editor from separate page first".

## Facts (2026-12-30)
- Production manifest: 86 entries, 35 thumb, 35 slides, 5 video, 0 site shots, 0 X shots (engine not installed yet). The
  list has 133 entries; the 47 new ones never went through the job.
- `https://opengraph.githubassets.com/1/<owner>/<repo>` returns GitHub's social card (PNG, 200, no auth) for every repo.
- YouTube stills: `https://img.youtube.com/vi/<id>/hqdefault.jpg`.
- blood-web has `pkg/web/canvas2d.blood` (BWC2 command buffer) and `pkg/web/gpu.blood` (BWGL v1, WebGL2 command buffer),
  with `js/blood-canvas2d.js` and `js/blood-gpu.js` runners. So Canvas 2D and WebGL2 are reachable from a Blood island.
- BodyParts3D (DBCLS): one OBJ per anatomical part (FMA ids), mm units. Clone with the files:
  `github.com/Kevin-Mattheus-Moerman/BodyParts3D` (931 MB; take only the parts needed, via raw URLs). Licence of the data:
  **CC BY-SA 2.1 Japan, (c) The Database Center for Life Science**; credit on every page that shows it, and the converted
  meshes stay CC BY-SA.

## Unit M, media to 100% (branch feat/media100, media member)
Thumb chain, first that exists: README image → site shot → X post shot → GitHub social card of the repo (path entries: of
the parent repo). Every entry then has a thumb; the letter tile only remains when even the card fails.
Slides add, in order: README images, README video posters, YouTube stills for YouTube links in the README (slide links out
to the video), site shot, post shot, the social card last. Fetch politely (same caps as now). Tests for the chain.
Deploy note: after deploy, start the job by hand (`sudo systemctl start --no-block awesome-blood-media.service`).
Gate: a local run over all 133 entries reports thumb 133/133 (or names each miss and why).

## The body: a renderer written in Blood (members scene, body; page /body/editor first)

**Scene contract (member `scene`, written by unit R first commit):**
- `Mesh { name, layer, rgb: u32, bbox_min: [f32;3], bbox_max: [f32;3], pos: Vec<u16> (x,y,z quantized to bbox), nrm: Vec<i8>
  (octahedral, 2 per vertex), idx: Vec<u32> }`; `Model { meshes, layers: Vec<Layer{id, name, on}> }`.
- `Flow { nodes: Vec<Node{id, name, p: [f32;3], kind: .Chamber|.Lung|.Bed|.Joint}>, edges: Vec<Edge{a, b, kind:
  .Artery|.Vein|.Pulmonary, r_mm: f32}> }`: the circulation as a graph laid on the model (heart chambers, lungs, organ and
  limb capillary beds incl. brain and both legs, aorta and its branches, venae cavae).
- `Blood { bpm, particles: Vec<Cell{edge, t, o2}> }`, `tick(flow, blood, dt)`: cells move along edges with a pulse shaped
  by the cardiac cycle; a cell in a bed gives up oxygen (o2 falls, colour bright red → dark purple-red), in the lungs it
  takes it back; the right heart sends to the lungs, the left heart to the body. Deterministic for a seed.
- `View { yaw, pitch, dist, w, h, layers_on, show_flow, show_cells }`.
- Binary model file `.bmesh`: "BMSH", v1, little-endian, part table then arrays as above. `flow.json` beside it.

**Unit R, renderer (branch feat/render, member `render` + `scene`):** one projection + shading core, four back ends:
- **SVG**: triangles projected, back faces culled, painter-sorted, flat Lambert shade, merged per layer; a triangle cap with
  the coarse LOD (≤ 8k triangles); vessels and cells as paths and circles. Works on the server (tier 0, no script).
- **ASCII**: a z-buffered raster at character resolution with a shade ramp, optional ANSI colour; served to `curl`.
- **Canvas 2D**: the same raster or sorted triangles through `canvas2d.blood` commands.
- **WebGL2**: buffers uploaded once through `gpu.blood`, one lit program for meshes, points for cells, lines for vessels.
- Pure, tested with a fixture model (a cube, a tube, a two-chamber flow); frame-time numbers in tests for a 50k-triangle
  fixture. No hand-written JS beyond blood-web's runners.

**Unit D, anatomy data (branch feat/anatomy, member `body` + a Blood converter `awesome_blood.body.convert`):**
- Pick parts: brain (cerebrum, cerebellum, brainstem), heart (four chambers or the whole heart surface), lungs, aorta and
  main arteries, venae cavae and main veins, skeleton (skull, spine, ribs, pelvis, both legs: femur, tibia, fibula, feet),
  leg muscles of one leg is optional. A script `site/scripts/body-fetch.ts` downloads only those OBJ files (raw URLs, polite)
  into `/Volumes/DATA/body3d/` (transient; it is a /Volumes path, so it runs in Terminal).
- The converter (Blood): OBJ parse → weld → vertex-clustering decimation to two LODs (fine for WebGL ≤ 150k triangles in
  total, coarse ≤ 8k for SVG/ASCII) → normals → quantize → `site/public/body/body-fine.bmesh`, `body-coarse.bmesh`. Budget:
  fine ≤ 2.5 MB brotli. Reports triangles per part.
- `flow.json`: the graph, node positions taken from part centroids and landmarks of the real meshes (heart chambers from
  the heart part, beds at the brain, arms, gut, kidneys, both legs and feet), checked by drawing it over the coarse model.
- `site/public/body/CREDITS` and the page credit line: "Anatomy: BodyParts3D, (c) The Database Center for Life Science,
  CC BY-SA 2.1 Japan".

**Unit E, the editor page (after R; branch feat/body-editor):** `/body/editor`, not linked from the home page yet.
- Left: the view; right: controls. Back end switch (SVG, Canvas, WebGL, ASCII) with the same scene; layers on/off with
  colour pickers; heart rate; cell count; auto-rotate; drag to orbit; show the flow graph; an editable flow JSON panel
  applied live (an error says which line and why, and keeps the last good graph); frame time and triangles drawn shown.
- Tier 0 (no script): the SVG frame rendered on the server with the query's settings, so the page shows a body without JS.
- `curl awesome-blood.olragon.com/body` prints the ASCII frame.
- Design: the site's tokens (ground, plasma, arterial); vessels arterial red, veins a venous purple that passes contrast as
  a line colour; text rules as before. Reduced motion: no auto-rotate, cells still on request.

**Unit D as built:** the mirror holds binary STL (version 3.0), not OBJ, so the converter reads STL. Arm bones are in the
skeleton so the arm beds lie in something; the other organs are fetched only to place their beds. Leg muscles are left
out. BodyParts3D has no leg arteries or veins, so the legs' vessels exist only in the flow graph.
Simplification is quadric edge collapse (Garland-Heckbert), not the vertex clustering written above, which left stair steps
and melted the coarse model. The fine model splits each layer's budget between its parts by surface area; the coarse one
splits 7,900 over the whole body by area times a layer weight (heart 4, brain and vessels 2, skeleton and lungs 1), at
least 100 a part (`body/parts.json`).
Model space is BodyParts3D's own, as `scene` defines it. Run:
`bun scripts/body-fetch.ts && blood run --release awesome_blood.body.convert.main` (in `site/`, in Terminal);
`bun scripts/body-draw.ts coarse out.svg` draws the graph over a model (`docs/design/shots/anatomy-*.png`).

## Renderer as built (unit R)
- **API.** `render.svg(model, flow, blood, view, label) -> Svg{text, stats}` · `render.ascii(model, flow, blood, view, colour) ->
  Ascii{text, stats}` (`view.w`, `view.h` are columns and rows) · `render.canvas(mut web.Canvas2d, model, flow, blood, view,
  dpr, max_faces) -> Stats` · `render.upload(mut web.GpuBuf, model)` once, then `render.frame(mut web.GpuBuf, model, flow,
  blood, view, dpr) -> Stats`. Upload again after a lost GL context or a new model.
- **WebGL2 has no depth buffer.** `blood-gpu.js` v4 asks for `depth: false` and has no depth-test op, so the GPU view is an
  deliberate X-ray (front faces, translucent, painted by layer from a faint skeleton to the
  heart, far to near within a layer; opacity by layer id in `render/gl.blood xray_of`). Faces inside one concave mesh can overlap in the wrong order.
  Exact hidden surfaces need a depth op upstream in blood-web, or a CPU sort per view: an (agy) follow-up.
- **Check it in a browser:** `bun site/scripts/render-shots.ts` (all four back ends on the fixtures).

## Editor as built (unit E)
- Members `editor` (settings, server frame, island) and `editor-wasm` (`body.wasm`, apart from the home page's module).
  `"body": true` in site.json turns `/body/editor` and `/body` on; models and runners are versioned `/assets/`.
- `scene.View` gained `focus`/`fx,fy,fz` (turn about the heart) and `beat` (the heart layer's size, all four back ends).
- All four back ends and the still frame paint the same X-ray: one table (`render.xray_of`) gives each layer its turn
  and opacity, so the heart shows through the ribs. Text characters draw a faint layer with thin glyphs and dim
  colour, and the heart over the vessel lines and cells.
- WebGL is the picked back end at load; the flow lines start off.
- `body-page.js` (under 30 lines) is the one hand-written script. blood-web v4 gives an island no clock, no GPU
  state and no pointer capture, so it reports frame time, a lost or restored context and a missing WebGL 2 to the
  island through a hidden field, and captures the drag's pointer. The island decides what each means.
- The models and the graph are served under the hash of their own bytes, immutable.
- Open: the runtime fetches with `cache: "no-store"` (`blood-net.js`, and `FetchOptions` has no cache field), so the
  model is still downloaded on each visit (1.2 MB brotli for WebGL).
- Check: `sh site/scripts/check-local.sh`, then `bun site/scripts/body-check.ts <url>` against a running server.

## Order
M, R and D run in parallel now. E starts when R's contract and SVG back end are on its branch. Merge order R, D, E, M.
Performance or architecture trouble in R (frame time, WebGL path) is an (agy) follow-up, not a blocker for the editor.
