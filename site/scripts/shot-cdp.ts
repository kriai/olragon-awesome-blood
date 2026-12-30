#!/usr/bin/env bun
// Screenshots in a throwaway headless Chrome, for what WebView cannot do: force reduced motion,
// click first, then shoot.
//   bun site/scripts/shot-cdp.ts <url> <out.png> [--w 1440] [--h 900] [--reduced] [--touch] [--click css] [--scroll css] [--wait ms] [--eval js]
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";

const args = Bun.argv.slice(2);
const opt = (name: string, fallback = "") => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const [url, out] = args;
const profile = mkdtempSync(`${tmpdir()}/shot-cdp-`);
const chrome = Bun.spawn(
  ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--hide-scrollbars"],
  { stderr: "pipe", stdout: "ignore" },
);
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
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data as string);
    waiting.get(m.id)?.(m);
  };
  const call = (method: string, params: object = {}) =>
    new Promise<any>((resolve, reject) => {
      waiting.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true })).result.value;

  await call("Emulation.setDeviceMetricsOverride", { width: Number(opt("w", "1440")), height: Number(opt("h", "900")), deviceScaleFactor: 1, mobile: args.includes("--touch") });
  if (args.includes("--touch")) await call("Emulation.setTouchEmulationEnabled", { enabled: true });
  if (args.includes("--reduced")) await call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await call("Page.navigate", { url });
  await Bun.sleep(Number(opt("wait", "2500")));
  if (opt("click")) {
    await run(`document.querySelector(${JSON.stringify(opt("click"))}).click()`);
    await Bun.sleep(1200);
  }
  if (opt("scroll")) await run(`document.querySelector(${JSON.stringify(opt("scroll"))}).scrollIntoView()`);
  if (opt("eval")) console.log(await run(opt("eval")));
  const shot = await call("Page.captureScreenshot", { format: "png" });
  await Bun.write(out, Buffer.from(shot.data, "base64"));
  console.log(out);
  ws.close();
} finally {
  chrome.kill();
  await chrome.exited;
  rmSync(profile, { recursive: true, force: true });
}
