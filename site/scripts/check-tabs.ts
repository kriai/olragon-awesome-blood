#!/usr/bin/env bun
// The edge is HTTP/1.1 and Chrome opens 6 connections per host, so a page that holds one open blocks
// the site once enough tabs are up. This opens 8 pages in one Chrome and checks that they all load,
// that a request from the last one is answered at once, that the strip still moves, and that polling
// comes back after the server was away. Run scripts/build.sh first.
//   bun site/scripts/check-tabs.ts                      starts the built server on fixtures
//   bun site/scripts/check-tabs.ts http://127.0.0.1:N   checks a running one (no restart check)
const TABS = 8;
const PATHS = ["/", "/vitals", "/how"];
const PORT = 3354;
const site = new URL("..", import.meta.url).pathname;
const given = Bun.argv[2];
const base = given ?? `http://127.0.0.1:${PORT}`;
let failed = false;

function check(ok: boolean, text: string) {
  console.log(`${ok ? "ok" : "FAIL"} ${text}`);
  failed ||= !ok;
}

function within<T>(ms: number, job: Promise<T>): Promise<T> {
  return Promise.race([job, Bun.sleep(ms).then(() => Promise.reject(new Error(`nothing after ${ms} ms`)))]);
}

async function start() {
  const server = Bun.spawn(
    [`${site}dist/server`, "--root", "..", "--assets", `${site}dist`, "--host", "127.0.0.1", "--port", String(PORT), "--vitals", "fixture", "--visitors", "fixture"],
    { cwd: site, stdout: "ignore", stderr: "ignore" },
  );
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${base}/healthz`).then((r) => r.ok, () => false)) return server;
    await Bun.sleep(100);
  }
  server.kill();
  throw new Error("the server did not start");
}

if (!given && (await fetch(`${base}/healthz`).then(() => true, () => false))) throw new Error(`port ${PORT} is already in use`);
let server = given ? undefined : await start();

const errors: string[] = [];
const views: Bun.WebView[] = [];
const read = (view: Bun.WebView) =>
  within(
    3000,
    view.evaluate(`JSON.stringify({
      strip: document.querySelector("polyline.machine")?.getAttribute("points") ?? document.querySelector("[data-bw-island]")?.textContent ?? "",
      polls: performance.getEntriesByType("resource").filter((e) => /\\/(vitals|figures)\\.json/.test(e.name)).length,
    })`) as Promise<string>,
  ).then((s) => JSON.parse(s) as { strip: string; polls: number });

/** How many times the island's picture changed, looking once a second. */
async function moves(view: Bun.WebView, seconds: number) {
  let last = (await read(view)).strip;
  let count = 0;
  for (let i = 0; i < seconds; i++) {
    await Bun.sleep(1000);
    const now = (await read(view)).strip;
    if (now !== last) count++;
    last = now;
  }
  return count;
}

try {
  for (let i = 0; i < TABS; i++) {
    const path = PATHS[i % PATHS.length];
    const view = new Bun.WebView({
      backend: "chrome",
      width: 1280,
      height: 800,
      console: (type, ...args) => { if (type === "error") errors.push(args.join(" ")); },
    });
    views.push(view);
    const t0 = performance.now();
    try {
      await within(10000, view.navigate(base + path));
      check(true, `tab ${i + 1} ${path} loaded in ${Math.round(performance.now() - t0)} ms`);
    } catch (err) {
      check(false, `tab ${i + 1} ${path} did not load: ${(err as Error).message}`);
      break;
    }
    // The island has to start (and take its connection, if it takes one) before the next tab opens.
    await Bun.sleep(700);
  }

  if (views.length === TABS && !failed) {
    const last = views[TABS - 1];
    const health = (await within(
      8000,
      last.evaluate(`(async () => {
        const t0 = performance.now();
        try {
          const r = await fetch("/healthz", { cache: "no-store", signal: AbortSignal.timeout(5000) });
          return JSON.stringify({ ok: r.ok, ms: Math.round(performance.now() - t0) });
        } catch (e) { return JSON.stringify({ ok: false, ms: Math.round(performance.now() - t0) }); }
      })()`) as Promise<string>,
    ).then((s) => JSON.parse(s))) as { ok: boolean; ms: number };
    check(health.ok && health.ms < 1000, `/healthz from tab ${TABS}: answered=${health.ok} in ${health.ms} ms`);

    for (const i of [0, 1, 2]) {
      const before = await read(views[i]);
      const count = await moves(views[i], 15);
      const after = await read(views[i]);
      check(count >= 3, `tab ${i + 1} ${PATHS[i]} changed ${count} times in 15 s, ${after.polls - before.polls} polls`);
    }

    if (server) {
      server.kill();
      await server.exited;
      await Bun.sleep(12000);
      server = await start();
      // The longest wait between two tries is 30 s.
      await Bun.sleep(31000);
      const count = await moves(views[0], 10);
      check(count >= 2, `after 12 s without a server, tab 1 changed ${count} times in 10 s`);
    } else {
      check(errors.length === 0, `console errors=${errors.length}`);
      for (const e of errors.slice(0, 5)) console.log("  " + e);
    }
  }
} finally {
  for (const view of views) view.close();
  server?.kill();
}
process.exit(failed ? 1 : 0);
