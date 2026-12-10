// Pure logic shared by the page and tests/lib.test.js. Each function is a port of the project it explains.

// --- Folio's page curl (Engine/PageTurn/CurlEffect.swift and CurlPath.swift) ---

/** Where the lifted point travels as a turn runs from 0 to 1, in page fractions. */
export function curlPoint(grab, end, arc, t) {
  return {
    x: grab.x + (end.x - grab.x) * t,
    y: grab.y + (end.y - grab.y) * t - arc * Math.sin(Math.PI * t),
  };
}

/**
 * The cylinder the page rolls over, in pixels: a point on its axis, the unit normal toward the lifted side,
 * and its radius. The spine is the left edge (x = 0).
 */
export function curlFold(size, grab, point, progress) {
  const { w } = size;
  const spine = { x: 0, y: grab.y };
  // Paper is held at the spine: the lifted point can't get further from it than the page is wide,
  // until the very end of the turn when the page swings clear.
  const reach = w * (1 + 0.6 * progress ** 4);
  const fx = point.x - spine.x, fy = point.y - spine.y;
  const fromSpine = Math.hypot(fx, fy);
  if (fromSpine > reach) point = { x: spine.x + (fx / fromSpine) * reach, y: spine.y + (fy / fromSpine) * reach };

  const dx = grab.x - point.x, dy = grab.y - point.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= 0.5) return { origin: { x: 0, y: 0 }, normal: { x: 1, y: 0 }, radius: 1, active: false };

  const normal = { x: dx / distance, y: dy / distance };
  // A small fold has a tight roll; it relaxes to its natural size as the page lifts.
  const radius = Math.min(Math.max(24, w * 0.09), Math.max(1, distance / Math.PI));
  // Shift the axis so the grabbed point, once rolled over, lands exactly on `point`.
  const shift = (Math.PI * radius) / 2;
  const mx = (grab.x + point.x) / 2, my = (grab.y + point.y) / 2;
  return { origin: { x: mx - normal.x * shift, y: my - normal.y * shift }, normal, radius, active: true };
}

// --- Opal's Reciprocal Rank Fusion (crates/opal-core/src/search/fusion.rs) ---

/** `score = Σ weight / (k + rank)`, ranks from 1. Best first; ties keep first-seen order. */
export function rrf(lists, k) {
  const scores = new Map(); // id -> [score, firstSeen]
  for (const [weight, items] of lists) {
    items.forEach((id, rank) => {
      if (!scores.has(id)) scores.set(id, [0, scores.size]);
      scores.get(id)[0] += weight / (k + rank + 1);
    });
  }
  return [...scores].sort((a, b) => b[1][0] - a[1][0] || a[1][1] - b[1][1]).map(([id, [s]]) => [id, s]);
}

// --- BeauVocab's SM-2 variant (src/lib/srs.ts) ---

const DAY = 86400000;
const RATING = { again: 0, hard: 2, good: 3, easy: 4 };

export const freshReview = (wordId) => ({ wordId, interval: 0, repetitions: 0, easeFactor: 2.5, nextReviewAt: 0 });

export function processRating(state, rating, now) {
  const q = RATING[rating];
  let { interval, repetitions, easeFactor } = state;
  if (q < 2) {
    repetitions = 0;
    interval = 1;
  } else {
    repetitions += 1;
    interval = repetitions === 1 ? 1 : repetitions === 2 ? 3 : Math.round(interval * easeFactor);
  }
  easeFactor = Math.max(1.3, easeFactor + (0.1 - (3 - q) * (0.08 + (3 - q) * 0.02)));
  if (rating === "hard" && interval > 1) interval = Math.max(1, Math.round(interval * 0.8));
  if (rating === "easy") interval = Math.round(interval * 1.3);
  return { ...state, interval, repetitions, easeFactor: Math.round(easeFactor * 100) / 100, nextReviewAt: now + interval * DAY };
}

// --- Online graph colouring (graphvisual src/algorithms) ---

function neighbours(edges) {
  const adj = new Map();
  for (const [u, v] of edges) {
    if (!adj.has(u)) adj.set(u, new Set());
    if (!adj.has(v)) adj.set(v, new Set());
    adj.get(u).add(v);
    adj.get(v).add(u);
  }
  return (x) => adj.get(x) ?? new Set();
}

const smallestFree = (used) => { let c = 1; while (used.has(c)) c++; return c; };

/** Each arriving vertex takes the smallest colour none of its already-revealed neighbours has. */
export function firstFit(order, edges) {
  const adj = neighbours(edges), colour = new Map();
  for (const v of order) colour.set(v, smallestFree(new Set([...adj(v)].filter((u) => colour.has(u)).map((u) => colour.get(u)))));
  return colour;
}

/**
 * CBIP: find v's component among revealed vertices, split it into two sides with v on side A,
 * and give v the smallest colour not used on side B.
 */
export function cbip(order, edges) {
  const adj = neighbours(edges), colour = new Map();
  for (const v of order) {
    const side = new Map([[v, 0]]), queue = [v];
    while (queue.length) {
      const x = queue.shift();
      for (const u of adj(x)) if (colour.has(u) && !side.has(u)) { side.set(u, 1 - side.get(x)); queue.push(u); }
    }
    colour.set(v, smallestFree(new Set([...side].filter(([, s]) => s === 1).map(([u]) => colour.get(u)))));
  }
  return colour;
}

// --- TransDrop ---

export const chunkCount = (bytes, chunk = 65536) => Math.ceil(bytes / chunk);
