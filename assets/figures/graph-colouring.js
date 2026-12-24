import * as G from "../geo.js";
import { $, canvas, ink } from "../kit.js";

// --- Players, ported from graphvisual site/src/colour.js. Colours from 1. ---
const least = (used) => { let c = 1; while (used.has(c)) c++; return c; };
const firstFit = (adj, colour, v) => least(new Set([...adj[v]].map((u) => colour[u])));
function cbip(adj, colour, v) {
  const side = new Map([[v, 0]]), queue = [v], other = new Set();
  while (queue.length) {
    const x = queue.shift();
    for (const y of adj[x]) if (!side.has(y)) {
      side.set(y, 1 - side.get(x));
      if (side.get(y)) other.add(colour[y]);
      queue.push(y);
    }
  }
  return least(other);
}

// --- The strip: ten territories in a row, and the order that hurts CBIP ---
const ROW = [9, 1, 2, 3, 0, 8, 5, 6, 7, 4]; // which arrival sits at each place
const PLACE = ROW.reduce((a, v, i) => ((a[v] = i), a), []);
const play = (next, count) => {
  const adj = ROW.map(() => new Set()), colour = [];
  for (let v = 0; v < count; v++) {
    for (const p of [PLACE[v] - 1, PLACE[v] + 1]) if (ROW[p] < v) { adj[v].add(ROW[p]); adj[ROW[p]].add(v); }
    colour[v] = next(adj, colour, v);
  }
  return colour;
};
{
  const root = $("#strip"), svg = $("[data-strips]", root), said = $("[data-said]", root), go = $("[data-next]", root);
  const names = ["pink", "marigold", "green", "paper", "ink"];
  let shown = 0;
  const draw = () => {
    const W = svg.clientWidth || 700, tall = W < 560 ? 74 : 104, gap = 34, warp = G.makeWarp(W < 560 ? 0.3 : 0.55);
    svg.setAttribute("viewBox", `0 0 ${W} ${2 * (tall + gap)}`);
    svg.innerHTML = [["CBIP", cbip], ["FirstFit", firstFit]].map(([name, next], r) => {
      const top = r * (tall + gap) + gap, colour = play(next, shown);
      const polys = G.cells(ROW.map((_, i) => ({ x: ((i + 0.5) / 10) * W, y: top + tall / 2, w: 0 })), [4, top, W - 4, top + tall]);
      return `<text x="2" y="${top - 10}" font-size="19" font-weight="700" fill="var(--ink)">${name}</text>` + polys.map((p, i) => {
        const c = colour[ROW[i]], x = ((i + 0.5) / 10) * W;
        const d = c ? "M" + p.flatMap((a, k) => { const b = p[(k + 1) % p.length], n = a[2] < 0 ? 1 : 12; return Array.from({ length: n }, (_, s) => { const q = [a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n], w = warp(...q); return `${(q[0] < 5 || q[0] > W - 5 ? q[0] : w[0]).toFixed(1)} ${q[1].toFixed(1)}`; }); }).join("L") + "Z" : "";
        return `<path d="${d}" fill="var(--${names[c - 1]})"/>` + (c ? `<text x="${x}" y="${top + tall / 2 + 9}" text-anchor="middle" font-size="${W < 560 ? 19 : 26}" font-weight="750" fill="var(--${c === 5 ? "paper" : "ink"})">${c}</text>` : "");
      }).join("");
    }).join("");
    const used = (f) => new Set(play(f, shown)).size;
    said.textContent = shown ? `${shown} of 10 revealed. CBIP has used ${used(cbip)}, FirstFit ${used(firstFit)}. Two would do.` : "Nothing revealed yet.";
    go.disabled = shown === 10;
  };
  go.addEventListener("click", () => { shown++; draw(); });
  $("[data-reset]", root).addEventListener("click", () => { shown = 0; draw(); });
  let w = 0;
  new ResizeObserver(() => { if (svg.clientWidth !== w) { w = svg.clientWidth; draw(); } }).observe(svg);
  shown = 4; // a useful still: the first joins have happened
}

// --- Density: measured, 200 graphs a point, rng(2026 * 1000 + round(10 d)), n = 128 ---
{
  const D = [0.5, 1, 2, 3, 4, 6, 8, 16, 32, 48];
  const FF = [2.715, 3.07, 3.82, 4.26, 4.74, 5.255, 5.69, 5.03, 3.035, 2.32];
  const CB = [2.8, 3.93, 4.82, 4.595, 4.365, 4.145, 4.035, 3.44, 2.71, 2.295];
  const root = $("#density"), slide = $("[data-slide]", root);
  const redraw = canvas($("[data-chart]", root), (w) => (w < 500 ? 0.9 : 0.62), (c, w, h) => {
    const L = 34, R = 14, T = 16, B = 34, x = (i) => L + (i / (D.length - 1)) * (w - L - R), y = (v) => T + ((6 - v) / 4) * (h - T - B);
    const at = +slide.value;
    c.font = "600 15px Anek"; c.fillStyle = ink("ink"); c.textAlign = "center";
    D.forEach((d, i) => { if (w > 460 || i % 2) c.fillText(d, x(i), h - 8); });
    c.textAlign = "left";
    [2, 3, 4, 5, 6].forEach((v) => c.fillText(v, 4, y(v) + 5));
    // Between the curves, the colour says who is winning. The crossing is interpolated.
    const k = 3 + (CB[3] - FF[3]) / (CB[3] - FF[3] + FF[4] - CB[4]), mid = FF[3] + (FF[4] - FF[3]) * (k - 3);
    const band = (from, to, colour) => {
      c.fillStyle = ink(colour); c.beginPath();
      const idx = D.map((_, i) => i).filter((i) => i >= from && i <= to);
      if (from > 0) c.moveTo(x(k), y(mid));
      idx.forEach((i) => c.lineTo(x(i), y(FF[i])));
      if (to < 9) c.lineTo(x(k), y(mid));
      idx.reverse().forEach((i) => c.lineTo(x(i), y(CB[i])));
      c.fill();
    };
    band(0, 3, "marigold"); band(4, 9, "green");
    c.lineJoin = "round"; c.lineWidth = 5; c.strokeStyle = ink("ink");
    for (const s of [FF, CB]) { c.beginPath(); s.forEach((v, i) => c.lineTo(x(i), y(v))); c.stroke(); }
    c.fillStyle = ink("ink"); c.font = "750 21px Anek";
    c.fillText("FirstFit", x(6) + 12, y(FF[6]) + 1); c.fillText("CBIP", x(1.05), y(CB[2]) - 4);
    for (const s of [FF, CB]) { c.beginPath(); c.arc(x(at), y(s[at]), 10, 0, 7); c.fill(); }
  });
  const say = () => {
    const i = +slide.value, a = FF[i], b = CB[i];
    $("[data-degree]", root).textContent = D[i];
    $("[data-lead]", root).textContent = a < b ? "FirstFit" : "CBIP";
    $("[data-said]", root).textContent = `uses fewer colours here: ${Math.min(a, b).toFixed(2)} against ${Math.max(a, b).toFixed(2)}, on average.`;
    slide.setAttribute("aria-valuetext", `degree ${D[i]}`);
    redraw();
  };
  slide.addEventListener("input", say);
  say();
}
