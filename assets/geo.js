// The mathematics of the map. No DOM in here, so tests/geo.test.js can run it in Node.

// --- Terrain: one fixed noise field that every border is pushed through ---

function hash(n) {
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
const lattice = (x, y, s) => hash((x * 374761393 + y * 668265263 + s * 1442695041) | 0) * 2 - 1;
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

function noise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi);
  const a = lattice(xi, yi, s), b = lattice(xi + 1, yi, s), c = lattice(xi, yi + 1, s), d = lattice(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const OCTAVES = [[210, 20], [74, 9], [27, 3.6], [11, 1.3]]; // wavelength, amplitude, in px

export function makeWarp(scale = 1) {
  return (x, y) => {
    let dx = 0, dy = 0;
    OCTAVES.forEach(([length, height], s) => {
      const l = length * scale, h = height * scale;
      dx += noise(x / l, y / l, s + 1) * h;
      dy += noise(x / l + 31.7, y / l + 11.3, s + 51) * h;
    });
    return [x + dx, y + dy];
  };
}

/** About three borders in ten were surveyed: straight, like the 49th parallel. */
export const surveyed = (i, j) => hash(Math.min(i, j) * 31 + Math.max(i, j) * 977) < 0.3;

// --- Territories: a power diagram, cut by half-planes ---

/** Keep the part of a polygon where nx*x + ny*y <= d. A vertex [x, y, tag] carries the tag of the edge leaving it. */
export function clip(poly, nx, ny, d, tag) {
  const out = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k], q = poly[(k + 1) % poly.length];
    const a = nx * p[0] + ny * p[1] - d, b = nx * q[0] + ny * q[1] - d;
    if (a <= 0) out.push(p);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      const t = a / (a - b);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, a < 0 ? tag : p[2]]);
    }
  }
  return out;
}

/** One convex cell per site {x, y, w}. Edge tags are the neighbour's index, or negative on the frame. */
export function cells(sites, [x0, y0, x1, y1]) {
  return sites.map((a, i) => {
    let poly = [[x0, y0, -1], [x1, y0, -2], [x1, y1, -3], [x0, y1, -4]];
    for (let j = 0; j < sites.length && poly.length; j++) {
      if (j === i) continue;
      const b = sites[j];
      poly = clip(poly, b.x - a.x, b.y - a.y, (b.x * b.x + b.y * b.y - b.w - a.x * a.x - a.y * a.y + a.w) / 2, j);
    }
    return poly;
  });
}

export function area(poly) {
  let s = 0;
  poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; });
  return Math.abs(s) / 2;
}

export function centroid(poly) {
  let x = 0, y = 0, s = 0;
  poly.forEach((a, k) => {
    const b = poly[(k + 1) % poly.length], c = a[0] * b[1] - b[0] * a[1];
    x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; s += c;
  });
  return [x / (3 * s), y / (3 * s)];
}

/** Solve m * x = b by elimination, overwriting both. Here m always leans on its diagonal, so no row swaps are needed. */
function eliminate(m, b) {
  const n = b.length;
  for (let c = 0; c < n; c++) for (let r = c + 1; r < n; r++) {
    const f = m[r][c] / m[c][c];
    if (!f) continue;
    for (let k = c; k < n; k++) m[r][k] -= f * m[c][k];
    b[r] -= f * b[c];
  }
  for (let r = n - 1; r >= 0; r--) {
    for (let k = r + 1; k < n; k++) b[r] -= m[r][k] * b[k];
    b[r] /= m[r][r];
  }
  return b;
}

/**
 * Find the weights that give every territory its target area, by Newton's method. A step that would squeeze a territory
 * out of existence is halved until it does not. Sites must be distinct and inside the frame. Returns the largest
 * relative error left.
 */
export function relax(sites, frame, steps = 40) {
  const measure = () => cells(sites, frame), sizes = (polys) => polys.map((p) => (p.length > 2 ? area(p) : 0));
  const worst = (areas) => Math.max(...areas.map((a, i) => Math.abs(sites[i].target - a) / sites[i].target));
  let polys = measure(), areas = sizes(polys);
  // Equal weights give the plain Voronoi diagram, in which nobody is empty.
  if (Math.min(...areas) < 1) { for (const s of sites) s.w = 0; polys = measure(); areas = sizes(polys); }
  let error = worst(areas);
  const least = Math.min(...areas, ...sites.map((s) => s.target)) / 2;
  for (let k = 0; k < steps && error > 1e-4; k++) {
    // A border of length l between sites d apart moves l / 2d of area for each unit of weight.
    const flow = sites.map((_, i) => sites.map((_, j) => (i === j ? 1e-9 : 0)));
    polys.forEach((poly, i) => poly.forEach((p, e) => {
      const j = p[2];
      if (j < 0) return;
      const q = poly[(e + 1) % poly.length];
      const rate = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2 / Math.hypot(sites[i].x - sites[j].x, sites[i].y - sites[j].y);
      flow[i][i] += rate; flow[i][j] -= rate;
    }));
    const step = eliminate(flow, sites.map((s, i) => s.target - areas[i])), from = sites.map((s) => s.w);
    let t = 1, better = false;
    for (; t > 1e-4 && !better; t /= 2) {
      sites.forEach((s, i) => { s.w = from[i] + t * step[i]; });
      polys = measure(); areas = sizes(polys);
      better = Math.min(...areas) >= least && worst(areas) < error;
    }
    if (!better) { sites.forEach((s, i) => { s.w = from[i]; }); break; }
    error = worst(areas);
  }
  return error;
}

/**
 * One step of making room: every territory drifts towards its own middle, and no two sites come closer than half the
 * sum of their radii. The held one goes where it is told. Returns the longest move made, in px.
 */
export function drift(sites, frame, held = -1, rate = 0.12) {
  const [x0, y0, x1, y1] = frame, polys = cells(sites, frame), before = sites.map((s) => [s.x, s.y]);
  const radius = sites.map((s) => Math.sqrt(s.target / Math.PI));
  sites.forEach((s, i) => {
    if (i === held || polys[i].length < 3) return;
    const [x, y] = centroid(polys[i]);
    s.x += (x - s.x) * rate; s.y += (y - s.y) * rate;
  });
  for (let round = 0; round < 6; round++) {
    for (let i = 0; i < sites.length; i++) for (let j = i + 1; j < sites.length; j++) {
      const a = sites[i], b = sites[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), short = (radius[i] + radius[j]) * 0.5 - d;
      if (short <= 0) continue;
      const ux = d > 1e-6 ? dx / d : 1, uy = d > 1e-6 ? dy / d : 0, mine = i === held ? 0 : j === held ? 1 : 0.5;
      a.x -= ux * short * mine; a.y -= uy * short * mine;
      b.x += ux * short * (1 - mine); b.y += uy * short * (1 - mine);
    }
    sites.forEach((s, i) => {
      const r = radius[i] * 0.45;
      s.x = Math.min(x1 - r, Math.max(x0 + r, s.x)); s.y = Math.min(y1 - r, Math.max(y0 + r, s.y));
    });
  }
  return Math.max(...sites.map((s, i) => Math.hypot(s.x - before[i][0], s.y - before[i][1])));
}

/** Which territories touch, and for how far. */
export function neighbours(polys, least = 1) {
  const adj = polys.map(() => new Map());
  polys.forEach((poly, i) => poly.forEach((p, k) => {
    if (p[2] < 0) return;
    const q = poly[(k + 1) % poly.length], length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (length >= least) { adj[i].set(p[2], length); adj[p[2]].set(i, length); }
  }));
  return adj;
}

/** SVG path of a cell with its borders pushed through the terrain. Both owners of a border get the same points. */
export function outline(poly, i, warp, step = 7) {
  const d = [];
  poly.forEach((p, k) => {
    const q = poly[(k + 1) % poly.length];
    const n = p[2] >= 0 && surveyed(i, p[2]) ? 1 : Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    for (let s = 0; s < n; s++) {
      const [x, y] = warp(p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n);
      d.push(x.toFixed(1) + " " + y.toFixed(1));
    }
  });
  return d.length ? "M" + d.join("L") + "Z" : "";
}

// --- Colour ---

/** Colour vertices in the order they arrive, each with the smallest free colour, for good. */
export function firstFit(adj, order) {
  const colour = [];
  for (const v of order) {
    const used = new Set([...adj[v].keys()].map((u) => colour[u]));
    let c = 0;
    while (used.has(c)) c++;
    colour[v] = c;
  }
  return colour;
}

/**
 * Exact k-colouring, hardest vertex first, that changes as few of `previous` as it can.
 * `keep` is a vertex whose colour must not change. Returns null if k colours are not enough.
 */
export function solve(adj, k, previous = [], keep = -1) {
  const n = adj.length, c = Array(n).fill(-1);
  let best = null, bestCost = Infinity, visited = 0;
  const hardest = () => {
    let pick = -1, most = -1;
    for (let v = 0; v < n; v++) {
      if (c[v] >= 0) continue;
      const s = new Set();
      for (const u of adj[v].keys()) if (c[u] >= 0) s.add(c[u]);
      const h = (v === keep ? 1e6 : s.size * 1000) + adj[v].size;
      if (h > most) { most = h; pick = v; }
    }
    return pick;
  };
  (function go(done, cost) {
    if (cost >= bestCost || visited > 20000) return;
    visited++;
    if (done === n) { best = c.slice(); bestCost = cost; return; }
    const v = hardest(), options = [];
    for (let q = 0; q < k; q++) {
      if (v === keep && previous[v] >= 0 && previous[v] < k && q !== previous[v]) continue;
      if ([...adj[v].keys()].every((u) => c[u] !== q)) options.push(q);
    }
    options.sort((a, b) => (b === previous[v]) - (a === previous[v]));
    for (const q of options) { c[v] = q; go(done + 1, cost + (previous[v] >= 0 && previous[v] !== q)); c[v] = -1; }
  })(0, 0);
  return best && { colour: best, visited, changed: bestCost };
}

// --- Lettering ---

/**
 * The largest box of a given aspect (width / height) inside a convex cell. Three unknowns, so the optimum sits where
 * three constraints meet: try every triple. Returns {x, y, h} for the centre and height, or null.
 */
export function fitBox(poly, aspect, pad) {
  const H = [];
  poly.forEach((p, k) => {
    const q = poly[(k + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey);
    if (l < 0.5) return;
    const nx = ey / l, ny = -ex / l;
    H.push([nx, ny, (Math.abs(nx) * aspect + Math.abs(ny)) / 2, nx * p[0] + ny * p[1] - pad]);
  });
  const det = (a, b, c, i, j, k) =>
    a[i] * (b[j] * c[k] - b[k] * c[j]) - a[j] * (b[i] * c[k] - b[k] * c[i]) + a[k] * (b[i] * c[j] - b[j] * c[i]);
  let best = null;
  for (let a = 0; a < H.length; a++) for (let b = a + 1; b < H.length; b++) for (let c = b + 1; c < H.length; c++) {
    const [A, B, C] = [H[a], H[b], H[c]], D = det(A, B, C, 0, 1, 2);
    if (Math.abs(D) < 1e-9) continue;
    const h = det(A, B, C, 0, 1, 3) / D;
    if (h <= 0 || (best && h <= best.h)) continue;
    const x = det(A, B, C, 3, 1, 2) / D, y = det(A, B, C, 0, 3, 2) / D;
    if (H.every((e) => e[0] * x + e[1] * y + e[2] * h <= e[3] + 1e-6)) best = { x, y, h };
  }
  return best;
}

/** Slide a w by h box from (x, y), where it fits, as far as it can go towards the middle of its cell. */
export function centre(poly, x, y, w, h, pad) {
  const [cx, cy] = centroid(poly);
  let t = 1;
  poly.forEach((p, k) => {
    const q = poly[(k + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey);
    if (l < 0.5) return;
    const nx = ey / l, ny = -ex / l, go = nx * (cx - x) + ny * (cy - y);
    const room = nx * (p[0] - x) + ny * (p[1] - y) - pad - (Math.abs(nx) * w + Math.abs(ny) * h) / 2;
    if (go > 1e-9) t = Math.min(t, Math.max(0, room / go));
  });
  return [x + (cx - x) * t, y + (cy - y) * t];
}

/** Bring starting positions to rest: every size right, and territories a little rounder than they were drawn. */
export function settle(sites, frame) {
  for (let k = 0; k < 12; k++) { relax(sites, frame); drift(sites, frame); }
  return relax(sites, frame);
}
