import * as G from "../geo.js";
import { $, still } from "../kit.js";

const root = $("#play"), svg = $("[data-map]", root), said = $("[data-said]", root);
const paint = ["pink", "marigold", "blue", "paper"]; // the figure stands on green
const AT = [[.14, .24], [.42, .2], [.73, .17], [.9, .5], [.6, .52], [.3, .6], [.12, .82], [.68, .85]];
const sites = AT.map(([x, y]) => ({ x, y, w: 0, target: 1 }));
const flat = (x, y) => [x, y];
let W = 0, H = 0, terrain = true, hold = true, colour = [], held = null, frame = 0, goal = null, blend = 1;

svg.innerHTML = sites.map((_, i) => `<path data-i="${i}" style="cursor:grab"/>`).join("") +
  sites.map((_, i) => `<text data-i="${i}" text-anchor="middle" font-weight="750" fill="var(--ink)" style="pointer-events:none">${i + 1}</text>`).join("");
const paths = svg.querySelectorAll("path"), marks = svg.querySelectorAll("text");

function draw() {
  const box = [6, 6, W - 6, H - 6], polys = G.cells(sites, box), adj = G.neighbours(polys);
  const warp = terrain ? G.makeWarp(W < 520 ? 0.45 : 0.8) : flat;
  if (!colour.length || adj.some((m, i) => [...m.keys()].some((j) => colour[i] === colour[j]))) {
    const s = G.solve(adj, 4, colour, held ? held.i : -1);
    if (colour.length) said.textContent = `Two neighbours matched, so ${s.changed} of 8 changed colour. The search looked at ${s.visited} positions.`;
    colour = s.colour;
  }
  polys.forEach((p, i) => {
    paths[i].setAttribute("d", terrain ? G.outline(p, i, warp) : "M" + p.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L") + "Z");
    paths[i].style.fill = `var(--${paint[colour[i]]})`;
    const f = G.fitBox(p, 0.7, 12), [x, y] = warp(f?.x ?? sites[i].x, f?.y ?? sites[i].y), size = Math.min(76, (f?.h ?? 20) * 0.8);
    marks[i].setAttribute("x", x); marks[i].setAttribute("y", y + size * 0.33); marks[i].setAttribute("font-size", size);
  });
}
function tick() {
  frame = 0;
  let busy = !!held;
  if (goal) {
    sites.forEach((s, i) => { s.x += (goal[i][0] * W - s.x) * (still.matches ? 1 : 0.09); s.y += (goal[i][1] * H - s.y) * (still.matches ? 1 : 0.09); });
    if (sites.every((s, i) => Math.hypot(goal[i][0] * W - s.x, goal[i][1] * H - s.y) < 1)) goal = null;
    busy = true;
  }
  const box = [6, 6, W - 6, H - 6];
  if (hold) {
    if (!goal) busy = G.drift(sites, box, held ? held.i : -1) > 0.06 || busy;
    const from = sites.map((s) => s.w);
    G.relax(sites, box);
    // After the button, walk to the right weights instead of jumping there.
    if (blend < 1) { sites.forEach((s, i) => { s.w = from[i] + (s.w - from[i]) * blend; }); blend = still.matches ? 1 : blend + 0.04; busy = true; }
  }
  else for (const s of sites) { s.w *= still.matches ? 0 : 0.88; busy ||= Math.abs(s.w) > 5; }
  draw();
  if (busy) wake();
}
const wake = () => { frame ||= requestAnimationFrame(tick); };

new ResizeObserver(() => {
  const w = svg.clientWidth;
  if (w === W) return;
  const h = Math.round(w * (w < 520 ? 1.05 : 0.5)), first = !W;
  sites.forEach((s, i) => { s.x = first ? AT[i][0] * w : (s.x / W) * w; s.y = first ? AT[i][1] * h : (s.y / H) * h; s.target = ((w - 12) * (h - 12)) / 8; if (first) s.w = 0; });
  W = w; H = h;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px";
  if (hold) G.relax(sites, [6, 6, W - 6, H - 6]);
  draw();
}).observe(svg);

const at = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
svg.style.touchAction = "none";
svg.addEventListener("pointerdown", (e) => {
  const i = e.target.dataset.i;
  if (i === undefined) return;
  const [x, y] = at(e);
  goal = null; held = { i: +i, dx: sites[i].x - x, dy: sites[i].y - y };
  svg.setPointerCapture(e.pointerId); wake();
});
svg.addEventListener("pointermove", (e) => {
  if (!held) return;
  const [x, y] = at(e), s = sites[held.i];
  s.x = Math.min(W - 24, Math.max(24, x + held.dx)); s.y = Math.min(H - 24, Math.max(24, y + held.dy));
});
for (const end of ["pointerup", "pointercancel"]) svg.addEventListener(end, () => { held = null; });

const toggle = (sel, set) => $(sel, root).addEventListener("click", (e) => {
  const on = e.currentTarget.getAttribute("aria-pressed") !== "true";
  e.currentTarget.setAttribute("aria-pressed", on); set(on); wake();
});
toggle("[data-terrain]", (on) => { terrain = on; });
toggle("[data-equal]", (on) => { hold = on; blend = 0; });
$("[data-shuffle]", root).addEventListener("click", () => {
  // Swap everyone's place, so that nearly every border is new.
  goal = AT.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  wake();
});
