import assert from "node:assert/strict";
import * as G from "../assets/geo.js";
import { sitesFor } from "../assets/atlas.js";

const frame = (w, h) => [0, 0, w, h];
const proper = (adj, colour) => adj.every((m, i) => [...m.keys()].every((j) => colour[i] !== colour[j]));

for (const [name, w, h] of [["tall", 360, 1200], ["tall", 390, 1200], ["tall", 820, 1180], ["wide", 1180, 820], ["wide", 1440, 900], ["wide", 2560, 1300]]) {
  const sites = sitesFor(name, w, h);
  assert(G.settle(sites, frame(w, h)) < 0.01, `${name} ${w}: areas settle`);
  const polys = G.cells(sites, frame(w, h));
  assert(Math.abs(polys.reduce((s, p) => s + G.area(p), 0) - w * h) < 1, "territories cover the frame exactly");
  const adj = G.neighbours(polys);
  adj.forEach((m, i) => m.forEach((_, j) => assert(adj[j].has(i), "borders are mutual")));
  const s = G.solve(adj, 4);
  assert(s && proper(adj, s.colour), "four colours, no two neighbours alike");
  assert.equal(G.solve(adj, 4, s.colour).changed, 0, "a good colouring is left alone");
}

// Drag anything anywhere: nobody is squeezed out, sizes hold, and the map comes to rest when it is let go.
{
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [name, w, h] of [["tall", 390, 1230], ["wide", 1440, 870]]) {
    const sites = sitesFor(name, w, h), box = frame(w, h);
    G.relax(sites, box);
    for (let n = 0; n < 40; n++) {
      const held = Math.floor(rnd() * sites.length), to = [rnd() * w, rnd() * h];
      for (let k = 0; k < 40; k++) {
        sites[held].x += (to[0] - sites[held].x) * 0.4; sites[held].y += (to[1] - sites[held].y) * 0.4;
        G.drift(sites, box, held);
        assert(G.relax(sites, box) < 0.01, "sizes hold on every frame of a drag");
      }
    }
    let k = 0;
    while (G.drift(sites, box) > 0.06) { G.relax(sites, box); assert(++k < 600, "the map comes to rest"); }
  }
}

// A thousand random maps: four colours are always enough, and the pinned territory keeps its colour.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let t = 0; t < 1000; t++) {
  const sites = Array.from({ length: 15 }, () => ({ x: rnd() * 1000, y: rnd() * 700, w: rnd() * 9000 }));
  const adj = G.neighbours(G.cells(sites, frame(1000)));
  const previous = sites.map(() => Math.floor(rnd() * 4)), pin = Math.floor(rnd() * 15);
  const s = G.solve(adj, 4, previous, pin);
  assert(s && proper(adj, s.colour) && s.colour[pin] === previous[pin]);
}

// K5 needs five.
const k5 = Array.from({ length: 5 }, (_, i) => new Map([0, 1, 2, 3, 4].filter((j) => j !== i).map((j) => [j, 1])));
assert.equal(G.solve(k5, 4), null);
assert.equal(new Set(G.firstFit(k5, [0, 1, 2, 3, 4])).size, 5);

// The largest 2:1 box in a 400 by 100 rectangle, 10 in from each side, is 80 high.
const box = G.fitBox([[0, 0, -1], [400, 0, -2], [400, 100, -3], [0, 100, -4]], 2, 10);
assert(Math.abs(box.h - 80) < 1e-6 && Math.abs(box.y - 50) < 1e-6);

// Both owners of a border draw the same points.
const warp = G.makeWarp(1), pts = (d) => new Set(d.slice(1, -1).split("L"));
const [a, b] = G.cells([{ x: 100, y: 100, w: 0 }, { x: 300, y: 130, w: 0 }], frame(400, 300));
const shared = [...pts(G.outline(a, 0, warp))].filter((p) => pts(G.outline(b, 1, warp)).has(p));
assert(shared.length >= 2);
console.log("geo ok");
