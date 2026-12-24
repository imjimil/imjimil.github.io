import { $, ink, canvas, loop, still } from "../kit.js";
// Digit strokes and forces from many-hands: src/lib/digits.ts and src/clocks/noodles.ts.
const STROKES = [
  [[.06, .78], [-.3, .62], [-.45, 0], [-.3, -.62], [0, -.8], [.3, -.62], [.45, 0], [.34, .56], [.14, .74]],
  [[-.3, .42], [-.08, .62], [.08, .8], [.09, .5], [.09, 0], [.09, -.8]],
  [[-.42, .42], [-.3, .7], [0, .8], [.33, .66], [.38, .32], [.1, -.12], [-.22, -.5], [-.44, -.76], [-.1, -.76], [.46, -.76]],
  [[-.4, .58], [-.12, .79], [.24, .72], [.36, .42], [.18, .12], [-.1, .04], [.24, -.04], [.44, -.36], [.28, -.7], [-.08, -.8], [-.42, -.56]],
  [[.47, -.3], [0, -.3], [-.47, -.29], [-.2, .16], [.17, .78], [.18, .3], [.18, -.8]],
  [[.4, .76], [0, .76], [-.32, .75], [-.36, .4], [-.38, .1], [-.05, .24], [.32, .1], [.44, -.28], [.26, -.68], [-.08, -.8], [-.42, -.58]],
  [[.3, .76], [-.08, .56], [-.36, .14], [-.44, -.34], [-.24, -.72], [.08, -.8], [.38, -.6], [.4, -.2], [.12, .05], [-.2, -.02], [-.36, -.2]],
  [[-.44, .75], [0, .76], [.43, .75], [.24, .34], [.02, -.14], [-.12, -.8]],
  [[.1, .09], [-.24, .24], [-.35, .5], [-.16, .76], [.16, .76], [.35, .5], [.2, .2], [-.18, -.02], [-.42, -.36], [-.24, -.74], [.1, -.8], [.4, -.56], [.38, -.22], [.18, 0]],
  [[.36, .2], [.14, -.04], [-.18, .02], [-.4, .3], [-.3, .66], [.02, .8], [.32, .62], [.42, .22], [.34, -.3], [.06, -.8]]];
const N = 60, R = 2.85, PLACE = [[-.68, -.98], [.68, -.98], [-.68, .98], [.68, .98]];
function stroke(d) { // centripetal Catmull-Rom, resampled evenly by length
  const P = STROKES[d], m = P.length - 1, ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) ** .5;
  const at = (u) => {
    const f = u * m, i = Math.min(Math.floor(f), m - 1), w = f - i, p1 = P[i], p2 = P[i + 1], p0 = P[i - 1] ?? ext(P[0], P[1]), p3 = P[i + 2] ?? ext(P[m], P[m - 1]), a = far(p0, p1), b = far(p1, p2), c = far(p2, p3);
    return [0, 1].map((k) => {
      const m1 = ((p1[k] - p0[k]) / a - (p2[k] - p0[k]) / (a + b) + (p2[k] - p1[k]) / b) * b, m2 = ((p2[k] - p1[k]) / b - (p3[k] - p1[k]) / (b + c) + (p3[k] - p2[k]) / c) * b;
      return p1[k] + m1 * w + (-3 * p1[k] + 3 * p2[k] - 2 * m1 - m2) * w * w + (2 * p1[k] - 2 * p2[k] + m1 + m2) * w ** 3;
    });
  };
  const M = 600, pts = Array.from({ length: M + 1 }, (_, i) => at(i / M)), L = [0], out = [];
  for (let i = 1; i <= M; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  for (let i = 0, j = 0; i < N; i++) { const want = (i / (N - 1)) * L[M]; while (j < M && L[j] < want) j++; out.push(pts[j]); }
  return out;
}
const strands = PLACE.flatMap((_, digit) => [-1, 0, 1].map((s) => ({ digit, s, a: Array.from({ length: N }, () => ({ x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, nx: 0, nz: 0, next: -1 })) })));
const root = $("#soup"), el = $("canvas", root), range = $("input", root), said = $("[data-said]", root);
let shown = "", hold = 26, slack = true, busy = 0, t = 0, auto = 0, scale = 1, cx = 0, cy = 0;

function show(text, instant) {
  [...text].forEach((d, digit) => {
    if (d === shown[digit]) return;
    const c = stroke(+d), [ox, oz] = PLACE[digit];
    for (const { s, a } of strands.filter((k) => k.digit === digit)) a.forEach((k, i) => {
      const p = c[Math.max(i - 1, 0)], q = c[Math.min(i + 1, N - 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, w = .125 * s * (1 + Math.sin(i * .5 + s) * .14);
      const x = ox + (c[i][0] - ((q[1] - p[1]) / l) * w) * 1.12, z = oz - (c[i][1] + ((q[0] - p[0]) / l) * w) * 1.12;
      if (instant) Object.assign(k, { x, z, tx: x, tz: z, vx: 0, vz: 0, next: -1 }); else Object.assign(k, { nx: x, nz: z, next: i * .013 + (s + 1) * .07 });
    });
  });
  shown = text;
}
function push(x, z, fx, fz, r = .85) {
  for (const { a } of strands) for (const k of a) { const d = Math.hypot(k.x - x, k.z - z); if (d < r) { const f = (1 - d / r) ** 2; k.vx += fx * f; k.vz += fz * f; } }
  busy = .25;
}
function tick(dt) {
  const pull = busy > 0 && slack ? Math.min(5, hold) : hold, fade = Math.exp(-5.2 * dt), sway = still.matches ? 0 : .012;
  for (const { a, s, digit } of strands) {
    a.forEach((q, i) => {
      if (q.next >= 0 && (q.next -= dt) < 0) { q.tx = q.nx; q.tz = q.nz; }
      const l = a[i - 1] ?? q, r = a[i + 1] ?? q, tx = q.tx + Math.sin(t * .9 + i * .16 + digit) * sway, tz = q.tz + Math.cos(t * .8 + i * .13 + s) * sway;
      q.vx = (q.vx + ((tx - q.x) * pull + ((l.x + r.x) / 2 - q.x) * 110) * dt) * fade;
      q.vz = (q.vz + ((tz - q.z) * pull + ((l.z + r.z) / 2 - q.z) * 110) * dt) * fade;
    });
    for (const q of a) { q.x += q.vx * dt; q.z += q.vz * dt; const d = Math.hypot(q.x, q.z), lim = R - .1; if (d > lim) { q.x *= lim / d; q.z *= lim / d; q.vx *= .4; q.vz *= .4; } }
  }
}
const redraw = canvas(el, (w) => (w < 560 ? 1 : .62), (c, w, h) => {
  scale = Math.min(w, h) / 2 / R; cx = w / 2; cy = h / 2;
  c.fillStyle = ink("ink"); c.beginPath(); c.arc(cx, cy, R * scale, 0, 7); c.fill();
  c.lineCap = c.lineJoin = "round"; c.lineWidth = .108 * scale;
  for (const { a, s } of strands) {
    c.strokeStyle = ink(s ? "marigold" : "pink"); c.beginPath();
    a.forEach((q, i) => { const x = cx + q.x * scale, y = cy + q.z * scale; if (!i) return c.moveTo(x, y); const p = a[i - 1]; c.quadraticCurveTo(cx + p.x * scale, cy + p.z * scale, (x + cx + p.x * scale) / 2, (y + cy + p.z * scale) / 2); });
    c.stroke();
  }
});
const now = () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + String(d.getMinutes()).padStart(2, "0"); };
const tell = () => { said.textContent = `It is ${shown.slice(0, 2)}:${shown.slice(2)}.` + (hold === 0 ? " With no memory, the noodles only know about each other." : ""); };
show(now(), true); tell();
const motion = loop(el, (dt) => {
  dt = Math.min(dt, .04); t += dt; busy -= dt;
  if (now() !== shown) { show(now(), still.matches); tell(); }
  if (auto > 0) { auto -= dt; const a = auto * 5; push(Math.cos(a) * 1.25, Math.sin(a) * 1.25, Math.sin(a) * 2.6, -Math.cos(a) * 2.6, 1.1); }
  tick(dt); redraw();
});
motion.start();
let last = null;
const at = (e) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left - cx) / scale, (e.clientY - r.top - cy) / scale]; }, cap = (v) => Math.max(-3, Math.min(3, v));
el.addEventListener("pointerdown", (e) => { last = at(e); if (Math.hypot(...last) > R) { last = null; return; } el.setPointerCapture(e.pointerId); });
el.addEventListener("pointermove", (e) => { if (!last) return; const p = at(e); push(p[0], p[1], cap((p[0] - last[0]) * 5), cap((p[1] - last[1]) * 5)); last = p; });
for (const end of ["pointerup", "pointercancel"]) el.addEventListener(end, () => { last = null; });
$("[data-stir]", root).addEventListener("click", () => { auto = 1.6; });
$("[data-slack]", root).addEventListener("click", (e) => { slack = !slack; e.target.setAttribute("aria-pressed", slack); });
range.addEventListener("input", () => { hold = +range.value; $("[data-n]", root).textContent = hold; tell(); });
