// What the live figures share.
export const still = matchMedia("(prefers-reduced-motion: reduce)");
export const $ = (sel, root = document) => root.querySelector(sel);
/** The current value of a colour token: pink, marigold, green, blue, ink or paper. */
export const ink = (name) => getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim();

/**
 * Calls draw(ctx, width, height) in CSS pixels at device resolution, again on resize and theme change.
 * `ratio` is height / width, or a function of the width. Returns a redraw function.
 */
export function canvas(el, ratio, draw) {
  const ctx = el.getContext("2d");
  let w = 0, h = 0, dpr = 1;
  const redraw = () => {
    if (!w) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
  };
  new ResizeObserver(() => {
    if (el.clientWidth === w) return;
    dpr = Math.min(3, devicePixelRatio || 1);
    w = el.clientWidth;
    h = Math.round(w * (typeof ratio === "function" ? ratio(w) : ratio));
    el.width = w * dpr; el.height = h * dpr; el.style.height = h + "px";
    redraw();
  }).observe(el);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
  document.fonts.ready.then(redraw);
  return redraw;
}

/** Runs step(seconds) each frame while `el` is on screen, until it returns false. */
export function loop(el, step) {
  let on = false, seen = false, last = 0;
  const frame = (t) => {
    if (!on || !seen) { last = 0; return; }
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    if (step(dt) === false) { on = false; last = 0; return; }
    requestAnimationFrame(frame);
  };
  new IntersectionObserver(([e]) => {
    const was = seen;
    seen = e.isIntersecting;
    if (seen && !was && on) requestAnimationFrame(frame);
  }).observe(el);
  return { start() { if (!on) { on = true; if (seen) requestAnimationFrame(frame); } }, stop() { on = false; } };
}
