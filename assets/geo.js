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

/** Each weight chases its territory's target area. Returns the largest relative error left. */
export function relax(sites, frame, steps) {
  let error = 0;
  for (let k = 0; k < steps; k++) {
    const polys = cells(sites, frame);
    error = 0;
    sites.forEach((s, i) => {
      const miss = s.target - area(polys[i]);
      s.w += 0.5 * miss;
      error = Math.max(error, Math.abs(miss) / s.target);
    });
  }
  return error;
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
