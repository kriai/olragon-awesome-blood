#!/usr/bin/env bun
// Drives /body/editor in headless Chrome: each back end draws the body and moves, a broken path
// names its line, drag turns the body, and nothing errors or scrolls sideways. Writes
// docs/design/shots/body-editor-*.png. Needs a running server.
//   bun site/scripts/body-check.ts [http://127.0.0.1:3352]
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";

const base = Bun.argv[2] ?? "http://127.0.0.1:3352";
const shots = `${import.meta.dir}/../../docs/design/shots`;
mkdirSync(shots, { recursive: true });

const profile = mkdtempSync(`${tmpdir()}/body-check-`);
const chrome = Bun.spawn(
  ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--hide-scrollbars"],
  { stderr: "pipe", stdout: "ignore" },
);
let failed = false;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "ok" : "FAIL"} ${what}`);
  failed ||= !ok;
};

try {
  let log = "";
  let browser = "";
  for await (const chunk of chrome.stderr) {
    log += new TextDecoder().decode(chunk);
    browser = log.match(/DevTools listening on (ws:\/\/\S+)/)?.[1] ?? "";
    if (browser) break;
  }
  const port = new URL(browser).port;
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve) => (ws.onopen = resolve));
  let id = 0;
  const waiting = new Map<number, (m: any) => void>();
  const errors: string[] = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data as string);
    if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) {
      errors.push(m.params.args.map((a: any) => a.value ?? a.description).join(" "));
    }
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && !/analytics|googletagmanager/.test(m.params.entry.url ?? "")) errors.push(m.params.entry.text);
    waiting.get(m.id)?.(m);
  };
  const call = (method: string, params: object = {}) =>
    new Promise<any>((resolve, reject) => {
      waiting.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
  const size = (w: number, h: number) => call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  const open = async (path: string) => {
    await call("Page.navigate", { url: base + path });
    await Bun.sleep(3000);
  };
  const shot = async (name: string, full = false) => {
    const s = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: full });
    await Bun.write(`${shots}/body-editor-${name}.png`, Buffer.from(s.data, "base64"));
  };
  // A fingerprint of what is on the stage, to see that it is drawn and that it moves.
  const stage = () =>
    run(`(async () => {
      const live = document.querySelector(".live[data-live]");
      if (!live) return { mode: "none", ink: 0, print: "" };
      const c = live.querySelector("canvas");
      if (c) return await new Promise((done) => requestAnimationFrame(() => setTimeout(() => {
        const copy = new OffscreenCanvas(c.width, c.height).getContext("2d");
        copy.drawImage(c, 0, 0);
        const d = copy.getImageData(0, 0, c.width, c.height).data;
        let ink = 0, sum = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) { ink++; sum = (sum + d[i - 3] * (i % 9973)) % 1000000007; }
        done({ mode: live.dataset.live, ink, print: ink + ":" + sum });
      }, 0)));
      const svg = live.querySelector("svg");
      const text = svg ? svg.innerHTML : live.textContent;
      return { mode: live.dataset.live, ink: text.replace(/\\s/g, "").length, print: text };
    })()`);
  const status = () => run(`document.querySelector(".status")?.textContent + " | " + (document.querySelector(".meter")?.textContent ?? "")`);
  const pick = (value: string) => run(`document.querySelector('input[name="view"][value="${value}"]').click()`);
  const sideways = () => run("document.documentElement.scrollWidth - document.documentElement.clientWidth");

  for (const d of ["Page", "Runtime", "Log"]) await call(`${d}.enable`);

  for (const [w, h] of [[1440, 1000], [390, 844]]) {
    await size(w, h);
    await open("/body/editor");
    for (const backend of ["canvas", "webgl", "svg", "ascii"]) {
      await pick(backend);
      await Bun.sleep(backend === "webgl" ? 4000 : 1500);
      const a = await stage();
      await Bun.sleep(400);
      const b = await stage();
      const said = await status();
      // WebGL clears its buffer once shown, so a read back can be empty; the screenshot shows it.
      const drawn = backend === "webgl" ? /[1-9]\d* triangles/.test(said) : a.ink > 500 && a.print !== b.print;
      check(a.mode === backend && drawn, `${w} ${backend}: ink ${a.ink}, moved ${a.print !== b.print}, ${said}`);
      await shot(`${backend}-${w}`);
    }
    check((await sideways()) <= 0, `${w}: nothing scrolls sideways`);
  }

  await size(1440, 1000);
  await open("/body/editor");
  await shot("page-1440", true);
  await run(`(() => {
    const t = document.querySelector(".flow-text");
    t.value = t.value.replace('"a":1,"b":2,', '"a":1,"b":999,');
    t.dispatchEvent(new Event("input", { bubbles: true }));
    t.closest("fieldset").scrollIntoView({ block: "end" });
  })()`);
  await Bun.sleep(600);
  const error = await run(`document.querySelector(".flow-error").textContent`);
  check(/^Line \d\d+: no point has the id 999\./.test(error), `broken path: ${error}`);
  check(/[1-9][\d,]* triangles/.test(await status()), "broken path: the body is still drawn");
  await shot("flow-error-1440");

  await size(1440, 1000);
  await open("/body/editor");
  await run(`(window.__lose = document.querySelector("#body-gl").getContext("webgl2").getExtension("WEBGL_lose_context"), __lose.loseContext())`);
  await Bun.sleep(500);
  check((await status()).startsWith("Redrawing"), `lost context: ${await status()}`);
  await run("__lose.restoreContext()");
  await Bun.sleep(1500);
  const back = await stage();
  check((await status()).includes("triangles") && back.mode === "webgl", `restored context: ${await status()}`);
  await shot("restored-1440");

  await pick("ascii");
  await Bun.sleep(800);
  const colours = await run(`new Set([...document.querySelectorAll(".text-frame span")].map((s) => s.style.color)).size`);
  check(colours >= 4, `text frame has ${colours} colours`);

  await open("/body/editor?beat=0&view=canvas");
  const at = JSON.parse(await run(`JSON.stringify(document.querySelector(".live").getBoundingClientRect())`));
  const move = (type: string, x: number, y: number, buttons: number) => call("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 });
  await move("mousePressed", at.x + at.width / 2, at.y + 100, 1);
  await move("mouseMoved", at.x + at.width / 2 + 60, at.y + 100, 1);
  await move("mouseMoved", 1400, 20, 1);
  await move("mouseReleased", 1400, 20, 0);
  await Bun.sleep(600);
  const released = (await stage()).print;
  await move("mouseMoved", at.x + at.width / 2, at.y + 200, 0);
  await move("mouseMoved", at.x + at.width / 2 - 150, at.y + 200, 0);
  await Bun.sleep(600);
  check(released !== "" && released === (await stage()).print, "a drag released outside the body has ended");

  const hide = await call("Page.addScriptToEvaluateOnNewDocument", {
    source: `const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === "webgl2" ? null : get.call(this, kind, ...rest); };`,
  });
  await open("/body/editor");
  await Bun.sleep(1500);
  const plain = await stage();
  check(plain.mode === "canvas" && (await status()).includes("no WebGL 2"), `no WebGL 2: ${plain.mode}, ${await status()}`);
  await call("Page.removeScriptToEvaluateOnNewDocument", { identifier: hide.identifier });

  await open("/body/editor?beat=0&view=svg&set=1&part=heart&part=arteries&part=veins&vessels=1");
  const before = (await stage()).print;
  const box = JSON.parse(await run(`JSON.stringify(document.querySelector(".live").getBoundingClientRect())`));
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 3];
  const mouse = (type: string, dx: number, buttons: number) => call("Input.dispatchMouseEvent", { type, x: x + dx, y, button: "left", buttons, clickCount: 1 });
  await mouse("mousePressed", 0, 1);
  for (let dx = 20; dx <= 200; dx += 20) await mouse("mouseMoved", dx, 1);
  await mouse("mouseReleased", 200, 0);
  await Bun.sleep(600);
  const after = (await stage()).print;
  check(before !== "" && before !== after, "drag turns the body");
  await Bun.sleep(600);
  check(after === (await stage()).print, "paused: the body holds still after the drag");

  await call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await open("/body/editor");
  const still = (await stage()).print;
  await Bun.sleep(800);
  check(still !== "" && still === (await stage()).print, "reduced motion: nothing moves until asked");
  await call("Emulation.setEmulatedMedia", { features: [] });

  await call("Emulation.setScriptExecutionDisabled", { value: true });
  await size(390, 844);
  await open("/body/editor?yaw=40");
  await shot("noscript-390");
  await call("Emulation.setScriptExecutionDisabled", { value: false });

  check(errors.length === 0, `console errors: ${errors.length}`);
  for (const e of errors.slice(0, 10)) console.log("  " + e);
  ws.close();
} finally {
  chrome.kill();
  await chrome.exited;
  rmSync(profile, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
