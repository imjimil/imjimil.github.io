// Run: node tests/lib.test.js
import assert from "node:assert/strict";
import { curlFold, curlPoint, rrf, processRating, freshReview, firstFit, cbip, chunkCount } from "../assets/lib.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const dot = (a, b) => a.x * b.x + a.y * b.y;

// --- curl geometry (port of Folio's CurlEffect.fold and CurlPath.base) ---
{
  const size = { w: 1000, h: 800 };
  assert.equal(curlFold(size, { x: 1000, y: 800 }, { x: 1000, y: 800 }, 0).active, false);

  const grab = { x: 1000, y: 800 }, point = { x: 600, y: 500 };
  const f = curlFold(size, grab, point, 0.3);
  assert.equal(f.active, true);
  near(f.radius, 90); // max(24, 0.09w) wins over distance/pi
  near(Math.hypot(f.normal.x, f.normal.y), 1);
  near(f.normal.x, 0.8); near(f.normal.y, 0.6); // points from the finger back toward the grabbed corner

  // The shader's back-of-page mapping: a pixel with d < 0 shows the page at p + n(pi r - 2d).
  // The grabbed corner, rolled over, must land exactly under the finger.
  const d = dot({ x: point.x - f.origin.x, y: point.y - f.origin.y }, f.normal);
  const k = Math.PI * f.radius - 2 * d;
  near(point.x + f.normal.x * k, grab.x, 1e-6);
  near(point.y + f.normal.y * k, grab.y, 1e-6);

  // A small lift rolls tightly.
  near(curlFold(size, grab, { x: 990, y: 800 }, 0).radius, 10 / Math.PI);

  // Paper is held at the spine: the lifted point can't travel further than the page is wide.
  const far = curlFold(size, { x: 1000, y: 400 }, { x: -3000, y: 400 }, 0);
  near(far.normal.x, 1); near(far.normal.y, 0);
  near(far.origin.x, (1000 + -1000) / 2 - Math.PI * far.radius / 2);

  const p = curlPoint({ x: 1, y: 0.8 }, { x: -1.5, y: 0.8 }, 0.09, 0.5);
  near(p.x, -0.25); near(p.y, 0.8 - 0.09);
}

// --- reciprocal rank fusion (port of opal-core search/fusion.rs) ---
{
  const out = rrf([[1, ["a", "b"]], [1, ["b", "c"]]], 60);
  assert.deepEqual(out.map(([id]) => id), ["b", "a", "c"]);
  near(out[0][1], 1 / 62 + 1 / 61);
  // Ties keep first-seen order.
  assert.deepEqual(rrf([[1, ["x"]], [1, ["y"]]], 60).map(([id]) => id), ["x", "y"]);
  // A zero weight list contributes nothing to the score.
  near(rrf([[0, ["a"]], [1, ["b"]]], 60).find(([id]) => id === "a")[1], 0);
}

// --- SM-2 variant (port of BeauVocab src/lib/srs.ts) ---
{
  let s = freshReview("w");
  const intervals = [];
  for (let i = 0; i < 3; i++) { s = processRating(s, "good", 0); intervals.push(s.interval); }
  assert.deepEqual(intervals, [1, 3, 8]);
  near(s.easeFactor, 2.8);
  s = processRating(s, "again", 0);
  assert.equal(s.interval, 1); assert.equal(s.repetitions, 0); near(s.easeFactor, 2.48);
  for (let i = 0; i < 20; i++) s = processRating(s, "again", 0);
  near(s.easeFactor, 1.3); // floor
  const e = processRating(processRating(processRating(freshReview("w"), "good", 0), "good", 0), "easy", 0);
  assert.equal(e.interval, Math.round(Math.round(3 * 2.7) * 1.3));
  const h = processRating(processRating(processRating(freshReview("w"), "good", 0), "good", 0), "hard", 0);
  assert.equal(h.interval, Math.max(1, Math.round(Math.round(3 * 2.7) * 0.8)));
  assert.equal(processRating(freshReview("w"), "good", 1000).nextReviewAt, 1000 + 86400000);
}

// --- online graph colouring (ports of graphvisual firstFit.js and CBIP.js) ---
{
  const path = [["a", "b"], ["b", "c"]];
  assert.deepEqual([...firstFit(["a", "b", "c"], path)], [["a", 1], ["b", 2], ["c", 1]]);
  assert.deepEqual([...firstFit(["a", "c", "b"], path)], [["a", 1], ["c", 1], ["b", 2]]);

  // FirstFit's trap: a bipartite graph presented so it needs k colours for 2k vertices.
  const order = ["x1", "y1", "x2", "y2", "x3", "y3", "x4", "y4"];
  const edges = [["x2", "y1"], ["y2", "x1"], ["x3", "y1"], ["x3", "y2"], ["y3", "x1"], ["y3", "x2"],
    ["x4", "y1"], ["x4", "y2"], ["x4", "y3"], ["y4", "x1"], ["y4", "x2"], ["y4", "x3"]];
  const ff = firstFit(order, edges);
  assert.equal(Math.max(...ff.values()), 4);
  for (const colouring of [ff, cbip(order, edges)]) {
    for (const [u, v] of edges) assert.notEqual(colouring.get(u), colouring.get(v), `${u}-${v} share a colour`);
    assert.equal(colouring.size, order.length);
  }
  // CBIP colours a lone vertex 1 and the far side of a component with the smallest colour unused there.
  assert.deepEqual([...cbip(["a", "b", "c"], path)], [["a", 1], ["b", 2], ["c", 1]]);
}

// --- TransDrop chunking ---
{
  assert.equal(chunkCount(0), 0);
  assert.equal(chunkCount(65536), 1);
  assert.equal(chunkCount(65537), 2);
  assert.equal(chunkCount(10, 4), 3);
}

console.log("ok");
