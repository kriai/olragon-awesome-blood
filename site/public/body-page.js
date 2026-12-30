// The three things an island cannot reach: a clock, the GPU's state and pointer capture. What it
// reads goes to editor/island.blood as an input event on a hidden field; the island decides.
const later = window.setTimeout.bind(window);
const tell = (value) => {
  const field = document.querySelector("input.bridge");
  if (!field) return;
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
};
// A drag that is released beside the body, or outside the window, still ends.
addEventListener("pointerdown", (e) => e.target.closest?.(".live")?.setPointerCapture(e.pointerId), true);
// Told a moment later, after blood-gpu.js has handled the same event.
addEventListener("webglcontextlost", () => later(tell, 0, "lost"), true);
addEventListener("webglcontextrestored", () => later(tell, 0, "restored"), true);
new MutationObserver(() => later(tell, 0, "nogpu")).observe(document.documentElement, { subtree: true, attributeFilter: ["data-bw-gpu"] });
// Frame time: the island draws inside the callback of its timer (the paces are editor.pace).
let last = 0;
window.setTimeout = (fn, ms, ...rest) =>
  ![33, 66, 125].includes(ms) ? later(fn, ms, ...rest) : later(() => {
    const start = performance.now();
    fn(...rest);
    const end = performance.now();
    if (end - last < 500) return;
    last = end;
    tell(`ms ${Math.max(1, Math.round(end - start))}`);
  }, ms);
