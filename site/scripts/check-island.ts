// Proves the WebAssembly island runs in a real browser: it hydrates, and the trace and readouts
// change without a reload. Needs a running server.
//   bun site/scripts/check-island.ts [http://127.0.0.1:3352]
const base = Bun.argv[2] ?? "http://127.0.0.1:3352";
let failed = false;

for (const path of ["/", "/vitals"]) {
  const errors: string[] = [];
  await using view = new Bun.WebView({
    width: 1280,
    height: 800,
    console: (type, ...args) => { if (type === "error") errors.push(args.join(" ")); },
  });
  await view.navigate(base + path);
  const read = () => view.evaluate(`JSON.stringify({
    points: document.querySelector("polyline.machine")?.getAttribute("points"),
    hydrated: document.querySelector("[data-bw-island]")?.getAttribute("data-bw-hydrated"),
    islands: document.querySelectorAll("[data-bw-island]").length,
    lines: document.querySelectorAll("polyline").length,
  })`).then((s) => JSON.parse(s as string));
  await Bun.sleep(1500);
  const before = await read();
  await Bun.sleep(4500);
  const after = await read();
  const ok = after.hydrated === "1" && before.points !== after.points && before.lines === after.lines && errors.length === 0;
  console.log(`${ok ? "ok" : "FAIL"} ${path}: hydrated=${after.hydrated} moved=${before.points !== after.points} polylines=${before.lines}->${after.lines} errors=${errors.length}`);
  for (const e of errors) console.log("  " + e);
  failed ||= !ok;
}
// /how has no trace: its island is proven by the numbers changing.
{
  const errors: string[] = [];
  await using view = new Bun.WebView({
    width: 1280,
    height: 800,
    console: (type, ...args) => { if (type === "error") errors.push(args.join(" ")); },
  });
  await view.navigate(base + "/how");
  const read = () => view.evaluate(`document.querySelector("[data-bw-island]")?.textContent`) as Promise<string>;
  await Bun.sleep(1500);
  const before = await read();
  await Bun.sleep(4500);
  const changed = before !== (await read());
  console.log(`${changed && errors.length === 0 ? "ok" : "FAIL"} /how: numbers moved=${changed} errors=${errors.length}`);
  for (const e of errors) console.log("  " + e);
  failed ||= !changed || errors.length > 0;
}
// Nothing may scroll sideways on a phone.
for (const path of ["/", "/vitals", "/how"]) {
  await using view = new Bun.WebView({ width: 390, height: 844 });
  await view.navigate(base + path);
  await Bun.sleep(1500);
  const width = (await view.evaluate("document.documentElement.scrollWidth")) as number;
  console.log(`${width <= 390 ? "ok" : "FAIL"} ${path} at 390 px: page is ${width} px wide`);
  failed ||= width > 390;
}
process.exit(failed ? 1 : 0);
