// Two things only the page can know. First: how long one frame of the body takes: the editor's island draws on a timer, and the whole frame
// (the WebAssembly call and the canvas replay) runs inside that timer's callback.
// Second, at the end: a browser without WebGL 2 is given the canvas instead.
const PACES = [33, 66, 125]; // editor.pace in editor/island.blood
const real = window.setTimeout.bind(window);
let last = 0;
window.setTimeout = (fn, ms, ...rest) =>
  !PACES.includes(ms)
    ? real(fn, ms, ...rest)
    : real(() => {
        const t0 = performance.now();
        fn(...rest);
        const t1 = performance.now();
        if (t1 - last < 500) return;
        last = t1;
        const out = document.getElementById("body-meter");
        if (out) out.textContent = `Last frame took ${Math.max(1, Math.round(t1 - t0))} ms.`;
      }, ms);

// blood-gpu.js marks a canvas it cannot get a context for.
new MutationObserver(() => {
  if (document.querySelector('canvas[data-bw-gpu="none"]')) document.querySelector('input[name="view"][value="canvas"]')?.click();
}).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["data-bw-gpu"] });
