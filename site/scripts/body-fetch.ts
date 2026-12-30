#!/usr/bin/env bun
/** Downloads the BodyParts3D meshes named in body/parts.json, one at a time, into a folder outside the repo.
 *  bun scripts/body-fetch.ts [folder]   (default /Volumes/DATA/body3d/bodyparts3d; skips files already whole) */
const out = Bun.argv[2] ?? "/Volumes/DATA/body3d/bodyparts3d";
const spec = await Bun.file(new URL("../body/parts.json", import.meta.url)).json();
const ids: string[] = [...new Set<string>([...spec.meshes, ...spec.landmarks].flatMap((m: { ids: string[] }) => m.ids))];

/** A binary STL is whole when its size matches the triangle count in its header. */
const whole = (b: ArrayBuffer) => b.byteLength >= 84 && b.byteLength === 84 + 50 * new DataView(b).getUint32(80, true);

let got = 0, kept = 0, bytes = 0;
const failed: string[] = [];
for (const id of ids) {
  const path = `${out}/${id}.stl`;
  const file = Bun.file(path);
  if ((await file.exists()) && whole(await file.arrayBuffer())) { kept++; bytes += file.size; continue; }
  try {
    const res = await fetch(spec.source + id + ".stl", { headers: { "user-agent": "body-fetch" }, signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.arrayBuffer();
    if (!whole(body)) throw new Error("not a whole binary STL");
    await Bun.write(path, body);
    got++; bytes += body.byteLength;
  } catch (e) {
    failed.push(`${id}: ${(e as Error).message}`);
  }
  await Bun.sleep(250);
}
console.log(`${ids.length} parts: ${got} fetched, ${kept} already there, ${failed.length} failed, ${(bytes / 1e6).toFixed(1)} MB in ${out}`);
if (failed.length) { console.error(failed.join("\n")); process.exit(1); }
