// Sends the CDP sequence of media/shooter.blood, one line of JSON per method: did it work, how long.
//   bun engine-probe.ts <site url | post:id> <out dir> [port]
const [what, out, port = "9222"] = process.argv.slice(2);
const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let id = 0, loaded = false;
const wait = new Map<number, (m: any) => void>();
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.method === "Page.loadEventFired") loaded = true;
  wait.get(m.id)?.(m);
};
ws.onclose = () => { for (const f of wait.values()) f({ error: { message: "browser closed the connection" } }); };
let session: string | undefined, failed = 0;
async function call(method: string, params: object = {}, note = "") {
  const at = performance.now(), mine = ++id;
  const m: any = await new Promise((ok) => {
    wait.set(mine, ok);
    setTimeout(() => ok({ error: { message: "no answer in 20 s" } }), 20000);
    ws.send(JSON.stringify({ id: mine, method, params, sessionId: session }));
  });
  wait.delete(mine);
  if (m.error) failed++;
  console.log(JSON.stringify({ method, note, ok: !m.error, ms: Math.round(performance.now() - at), error: m.error?.message }));
  return m.result ?? {};
}
const metrics = (scale: number) => call("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: scale, mobile: false }, `scale ${scale}`);
async function capture(name: string, extra: object = {}) {
  const { data } = await call("Page.captureScreenshot", { format: "png", ...extra }, name);
  if (!data) return;
  const png = Buffer.from(data, "base64");
  await Bun.write(`${out}/${name}.png`, png);
  console.log(JSON.stringify({ picture: name, width: png.readUInt32BE(16), height: png.readUInt32BE(20), bytes: png.length, sinceStartMs: Math.round(performance.now() - start) }));
}
async function load(url: string) {
  loaded = false;
  const r = await call("Page.navigate", { url }, url);
  if (r.errorText) { failed++; console.log(JSON.stringify({ navigateError: r.errorText })); }
  const at = performance.now();
  while (!loaded && performance.now() - at < 20000) await Bun.sleep(100);
  console.log(JSON.stringify({ method: "Page.loadEventFired", ok: loaded, ms: Math.round(performance.now() - at) }));
  await Bun.sleep(1500);
}
const start = performance.now();
const { targetId } = await call("Target.createTarget", { url: "about:blank" });
session = (await call("Target.attachToTarget", { targetId, flatten: true })).sessionId;
await call("Page.enable");
await call("Emulation.setScrollbarsHidden", { hidden: true });
if (what.startsWith("post:")) {
  await metrics(2);
  await load(`https://platform.twitter.com/embed/Tweet.html?id=${what.slice(5)}&theme=dark&dnt=true`);
  const card = "(function(){var a=document.querySelector('article');if(!a)return '';var r=a.getBoundingClientRect();return [r.left,r.top+window.scrollY,r.width,r.height].map(Math.round).join(' ')})()";
  let box: number[] = [];
  for (let i = 0; i < 16; i++) {
    const r = await call("Runtime.evaluate", { expression: card, returnByValue: true }, "card box");
    box = String(r.result?.value ?? "").split(" ").map(Number);
    if (box.length === 4 && box[2] > 0 && box[3] > 0) break;
    await Bun.sleep(1000);
  }
  if (box.length === 4) {
    // Measured again after a pause, as the job does: the pictures inside the card arrive late.
    await Bun.sleep(1500);
    box = String((await call("Runtime.evaluate", { expression: card, returnByValue: true }, "card box again")).result?.value ?? "").split(" ").map(Number);
    console.log(JSON.stringify({ box }));
    await capture("post", { captureBeyondViewport: true, clip: { x: box[0], y: box[1], width: box[2], height: Math.min(box[3], 1600), scale: 1 } });  } else failed++;
} else {
  await metrics(1);
  await load(what);
  await capture("once");
  await metrics(2);
  await Bun.sleep(1500);
  await capture("twice");
}
session = undefined;
await call("Target.closeTarget", { targetId });
console.log(JSON.stringify({ totalMs: Math.round(performance.now() - start), failed }));
ws.close();
process.exit(failed ? 1 : 0);
