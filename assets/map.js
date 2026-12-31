// The map: puts geo.js on screen. The list of links in the HTML is the map without JavaScript.
import * as G from "./geo.js";
import { IDS, INKS as NAMES, LAYOUTS, PREFERRED } from "./atlas.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const SVG = "http://www.w3.org/2000/svg";
const WIDTHS = [75, 85, 95, 105, 115, 125];
const store = {
  get: (k) => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: nothing to remember */ } },
};

export async function startMap(map) {
  await Promise.all([document.fonts.load("750 100px Anek"), document.fonts.load("450 16px Anek")]);

  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("aria-hidden", "true");
  const land = IDS.map((id, i) => {
    const el = map.querySelector(`[data-id="${id}"]`);
    const path = document.createElementNS(SVG, "path");
    svg.append(path);
    return { id, i, el, path, link: el.querySelector("a"), name: el.querySelector("b"), about: el.querySelector("small"), x: 0, y: 0, w: 0, target: 1, now: null };
  });
  map.prepend(svg);
  map.classList.add("live");
  const home = land[0], status = map.querySelector(".status");

  let W = 0, H = 0, layout = "", warp, scale = 1, pad = 16, small = 15, colour = [], adj = [], frame = 0, moved = false, leaving = false;

  // --- Lettering: measure once, then no layout work while things move ---
  const ruler = document.createElement("span");
  ruler.className = "ruler";
  map.append(ruler);
  const wide = (text, css) => { ruler.style.cssText = css; ruler.textContent = text; return ruler.offsetWidth; };
  for (const t of land.slice(1)) {
    const text = t.name.textContent.trim(), words = text.split(" ");
    t.settings = [text, ...(words.length > 1 ? [words.join("\n")] : [])].map((s) => ({
      text: s, lines: s.split("\n").length,
      widths: WIDTHS.map((w) => wide(s, `font-size:100px;font-weight:750;letter-spacing:-.02em;font-stretch:${w}%`)),
    }));
    t.tail = /[gjpqy]/.test(text.split(" ").at(-1)); // a descender needs air under it
    t.words = t.about.textContent.trim().split(" ").map((s) => wide(s, "font-size:100px;font-weight:450") / 100);
  }
  const space = (wide("n n", "font-size:100px;font-weight:450") - wide("nn", "font-size:100px;font-weight:450")) / 100;

  // Greedy wrap in ems: returns the line count for a column `width` px wide.
  const lineCount = (words, size, width) => {
    const max = width / size;
    let lines = 1, x = 0;
    for (const w of words) {
      if (x && x + space + w > max) { lines++; x = w; } else x += (x ? space : 0) + w;
    }
    return lines;
  };

  function letter(t, poly) {
    const cap = Math.min(150, W * 0.15), column = small * 7.2;
    const fits = (s, k, size, about) => {
      const w0 = (s.widths[k] * size) / 100, w = about ? Math.max(w0, column) : w0;
      const h = s.lines * size * 0.84 + (about ? size * (t.tail ? 0.17 : 0.02) + small * 0.6 + lineCount(t.words, small, w) * small * 1.16 : 0);
      const f = G.fitBox(poly, w / h, pad);
      return f && f.h >= h ? { x: f.x, y: f.y, w, h, size } : null;
    };
    for (const about of [true, false]) {
      let best = null, mine = null;
      for (const s of t.settings) for (let k = 0; k < WIDTHS.length; k++) {
        const same = t.to && t.to.about === about && t.to.text === s.text && t.to.stretch === WIDTHS[k];
        // A description that is showing stays a little longer than one that is not comes back.
        let lo = about ? (t.to?.about ? 22 : 25) : 13, hi = cap, got = fits(s, k, lo, about);
        if (!got || (best && !same && !fits(s, k, best.size * 1.01, about))) continue;
        for (let n = 0; n < 7; n++) { const mid = (lo + hi) / 2, f = fits(s, k, mid, about); if (f) { got = f; lo = mid; } else hi = mid; }
        got = { ...got, stretch: WIDTHS[k], text: s.text, about };
        if (same) mine = got;
        if (!best || got.size > best.size) best = got;
      }
      // Two settings that fit about equally well must not take turns: change only for a clear gain.
      if (best) {
        const to = mine && mine.size * 1.08 > best.size ? mine : best;
        // A little smaller than the largest that fits leaves slack to sit in the middle.
        to.size *= 0.94; to.w = about ? Math.max(to.w * 0.94, Math.min(to.w, column)) : to.w * 0.94;
        [to.x, to.y] = G.centre(poly, to.x, to.y, to.w, to.h, pad);
        return to;
      }
    }
    // Nobody loses their name: with no box that fits, the narrowest setting stands in the middle.
    const s = t.settings.at(-1), [x, y] = G.centroid(poly);
    return { x, y, w: (s.widths[0] * 13) / 100, size: 13, stretch: WIDTHS[0], text: s.text, about: false };
  }

  function placeHome(poly) {
    // The introduction has a fixed reading size; only its position and column answer to the map.
    let best = null;
    for (const w of home.sizes) {
      const f = G.fitBox(poly, w.w / w.h, pad);
      // The width in use has to stop fitting before another gets a turn, and a new one has to fit with room to spare.
      const now = home.to?.w === w.w;
      if (f && f.h >= w.h * (now ? 0.98 : home.to ? 1.05 : 1) && (!best || now || (w.w > best.w && home.to?.w !== best.w))) best = { ...w, x: f.x, y: f.y };
    }
    home.tight = !best;
    if (!best) { const w = home.sizes[0], f = G.fitBox(poly, w.w / w.h, pad) ?? { x: W / 2, y: H / 8 }; best = { ...w, x: f.x, y: f.y }; }
    if (!home.tight) [best.x, best.y] = G.centre(poly, best.x, best.y, best.w, best.h, pad);
    return best;
  }

  // --- Drawing ---
  // The section below overlaps the last strip of the map, so nothing there counts as land.
  const edge = () => [0, 0, W, H - 30], beyond = () => [-70, -70, W + 70, H + 70];
  function draw(ease = 1) {
    const inside = G.cells(land, edge()), outside = G.cells(land, beyond());
    let rush = 0;
    adj = G.neighbours(inside);
    for (const t of land) {
      t.path.setAttribute("d", G.outline(outside[t.i], t.i, warp));
      const poly = inside[t.i], to = poly.length > 2 ? (t === home ? placeHome(poly) : letter(t, poly)) : null;
      t.el.style.visibility = to ? "" : "hidden";
      if (!to) { t.now = t.to = null; continue; }
      t.to = to;
      // A label rides the same terrain as its borders, but never off the frame.
      const shift = warp(to.x, to.y), room = Math.min(W / 2, to.w / 2 + pad);
      const wx = Math.min(W - room, Math.max(room, shift[0])), wy = shift[1];
      const n = t.now ?? { x: wx, y: wy, w: to.w, size: to.size, stretch: to.stretch };
      for (const [k, v] of Object.entries({ x: wx, y: wy, w: to.w, size: to.size, stretch: to.stretch })) n[k] += (v - n[k]) * ease || 0;
      t.now = n;
      rush = Math.max(rush, Math.abs(wx - n.x), Math.abs(wy - n.y), Math.abs(to.size - n.size));
      const style = t.el.style;
      style.transform = `translate(${n.x.toFixed(1)}px,${n.y.toFixed(1)}px) translate(-50%,-50%)`;
      if (t === home) { style.width = to.w + "px"; continue; }
      style.width = Math.ceil(Math.max(to.w, n.w)) + 2 + "px";
      t.name.style.fontSize = n.size.toFixed(1) + "px";
      t.name.style.fontStretch = n.stretch.toFixed(1) + "%";
      if (t.text !== to.text) t.name.textContent = t.text = to.text;
      t.about.hidden = !to.about;
      t.about.style.marginTop = ((t.tail ? 0.17 : 0.02) * n.size + small * 0.6).toFixed(1) + "px";
    }
    return rush;
  }

  function paint(next) {
    colour = next;
    for (const t of land) {
      const c = colour[t.i];
      t.path.style.fill = c === undefined || c < 0 ? "var(--paper)" : c > 3 ? "var(--ink)" : `var(--${NAMES[c]})`;
      t.el.classList.toggle("fifth", c > 3);
    }
  }
  const borders = () => adj.reduce((s, m) => s + m.size, 0) / 2;
  function resolve(keep = -1) {
    const clash = adj.some((m, i) => [...m.keys()].some((j) => colour[i] === colour[j]));
    if (!clash && colour.length) return 0;
    const s = G.solve(adj, 4, colour, keep);
    if (!s) return 0;
    paint(s.colour);
    remember();
    return s.changed;
  }
  const remember = () => store.set("inks", Object.fromEntries(land.map((t) => [t.id, NAMES[colour[t.i]]])));
  const say = (text) => { status.textContent = text; };

  function tick() {
    frame = 0;
    if (leaving) return;
    if (held) { held.x += (aim[0] - held.x) * 0.4; held.y += (aim[1] - held.y) * 0.4; }
    const pace = G.drift(land, edge(), held ? held.i : -1);
    G.relax(land, edge());
    const rush = draw(still.matches ? 1 : 0.3), changed = resolve(held ? held.i : -1);
    if (changed) say(`That border move changed ${changed} ${changed === 1 ? "colour" : "colours"}. ${borders()} borders, still four colours.`);
    if (pace > 0.06 || rush > 0.3) wake();
  }
  const wake = () => { frame ||= requestAnimationFrame(tick); };

  // --- Size ---
  function measure() {
    const r = map.getBoundingClientRect();
    if (Math.abs(r.width - W) < 1 && Math.abs(r.height - H) < 1) return;
    const old = [W, H];
    W = r.width; H = r.height;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    scale = Math.min(1.25, Math.max(0.55, Math.sqrt(W * H) / 1140));
    warp = G.makeWarp(scale);
    pad = 8 + 20 * scale;
    small = Math.min(18, Math.max(14, W / 92));
    map.style.setProperty("--small", small + "px");
    home.sizes = [];
    for (let w = Math.min(330, W - 2 * pad - 8); w <= 560; w += 24) { home.el.style.width = w + "px"; home.sizes.push({ w, h: home.el.offsetHeight }); }
    const next = W / H > 1.05 ? "wide" : "tall", L = LAYOUTS[next];
    if (next !== layout || !moved) {
      for (const t of land) { t.x = L[t.id][0] * W; t.y = L[t.id][1] * H; t.w = 0; t.now = null; }
      moved = false;
    } else for (const t of land) { t.x *= W / old[0]; t.y *= H / old[1]; }
    layout = next;
    home.to = null;
    // The introduction is promised the room its words need; everyone else shares the rest.
    const area = W * (H - 30), total = IDS.reduce((s, id) => s + L[id][2], 0);
    const need = Math.min(...home.sizes.map((s) => (s.w + pad * 2.6) * (s.h + pad * 2.6))) * 1.22;
    let mine = Math.min(area * 0.42, Math.max(need, (L.home[2] / total) * area));
    for (let tries = 0; tries < 8; tries++) {
      for (const t of land) t.target = t === home ? mine : (L[t.id][2] / (total - L.home[2])) * (area - mine);
      if (moved) G.relax(land, edge()); else G.settle(land, edge());
      placeHome(G.cells(land, edge())[0]);
      if (!home.tight) break;
      mine *= 1.07;
    }
    draw(1);
    if (colour.length) resolve();
  }

  // --- Moving a border ---
  let held = null, aim = null, start = null, timer = 0, dropped = 0;
  const point = (e) => { const r = map.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const owner = (e) => land.find((t) => t.path === e.target || t.el.contains(e.target));
  function grab(t, x, y) { held = t; moved = true; aim = [t.x, t.y]; start.at = [t.x, t.y, x, y]; map.classList.add("moving"); wake(); }
  function drag(x, y) {
    aim = [Math.min(W, Math.max(0, start.at[0] + x - start.at[2])), Math.min(H - 30, Math.max(0, start.at[1] + y - start.at[3]))];
    wake();
  }
  function drop() { clearTimeout(timer); held = null; start = null; map.classList.remove("moving"); }

  map.addEventListener("pointerdown", (e) => {
    if (e.button || leaving || start) return;
    const t = owner(e);
    if (!t || e.target.closest(".home a")) return;
    const [x, y] = point(e);
    start = { t, x, y, dragged: false, id: e.pointerId };
    // A finger scrolls the page unless it rests on a name first.
    if (e.pointerType === "touch") timer = setTimeout(() => { if (start) { start.dragged = true; grab(t, x, y); navigator.vibrate?.(8); } }, 260);
  });
  addEventListener("pointermove", (e) => {
    if (e.pointerId !== start?.id) return;
    const [x, y] = point(e);
    if (held) return drag(x, y);
    if (Math.hypot(x - start.x, y - start.y) < 6) return;
    if (e.pointerType === "touch") return drop();
    start.dragged = true;
    grab(start.t, start.x, start.y);
    drag(x, y);
  });
  // Letting go also clicks whatever is underneath, and that must not open it.
  addEventListener("pointerup", (e) => { if (e.pointerId !== start?.id) return; if (start.dragged) dropped = performance.now(); drop(); });
  addEventListener("pointercancel", (e) => { if (e.pointerId === start?.id) drop(); });
  addEventListener("blur", drop);
  map.addEventListener("touchmove", (e) => { if (held) e.preventDefault(); }, { passive: false });
  map.addEventListener("dragstart", (e) => e.preventDefault());
  map.addEventListener("contextmenu", (e) => { if (held) e.preventDefault(); });
  map.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const t = land.find((l) => l.link === e.target);
    if (!by || !t || t === home) return;
    e.preventDefault();
    moved = true;
    t.x += by[0] * 24; t.y += by[1] * 24; // drift() keeps it on the map
    wake();
  });

  // --- Following a territory: it takes the whole map, then its page opens in the same colour ---
  map.addEventListener("click", (e) => {
    if (performance.now() - dropped < 350) return e.preventDefault();
    const t = owner(e);
    if (!t || t === home || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (leaving) return;
    remember();
    if (still.matches) { location.href = t.link.href; return; }
    leaving = true;
    const from = t.w, reach = 2.2 * (W * W + H * H), began = performance.now();
    (function grow(now) {
      const k = Math.min(1, Math.max(0, (now - began) / 460));
      t.w = from + reach * k ** 3;
      draw(0.4);
      if (k < 1) requestAnimationFrame(grow); else location.href = t.link.href;
    })(began);
  });
  addEventListener("pageshow", (e) => { if (e.persisted) { leaving = false; W = 0; for (const t of land) t.now = null; moved = false; measure(); } });

  // --- Arrival: his research in two seconds ---
  measure();
  const rest = () => say(`${land.length} territories, ${borders()} borders, four colours.`);
  const seen = store.get("inks");
  const known = seen && IDS.map((id) => NAMES.indexOf(seen[id]));
  if (known || still.matches || document.hidden) {
    colour = known && known.every((c) => c >= 0) ? known : G.solve(adj, 4, PREFERRED[layout]).colour;
    paint(colour); resolve(); rest(); remember();
  } else {
    // An order in which colouring on arrival, for good, runs out of four colours.
    let seed = 11, order, online;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 400; n++) {
      order = IDS.map((_, i) => i).map((i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
      online = G.firstFit(adj, order);
      if (Math.max(...online) >= 4) break;
    }
    const used = Math.max(...online) + 1, partial = Array(IDS.length).fill(-1);
    paint(partial);
    for (const v of order) { await new Promise((r) => setTimeout(r, 62)); partial[v] = online[v]; paint(partial.slice()); }
    if (used > 4) {
      say(`Coloured one at a time, on arrival, this map needed ${used === 5 ? "five" : used}. With hindsight, four.`);
      await new Promise((r) => setTimeout(r, 750));
    } else rest();
    paint(G.solve(adj, 4, PREFERRED[layout]).colour);
    remember();
  }
  map.classList.add("ready");
  new ResizeObserver(measure).observe(map);
}
