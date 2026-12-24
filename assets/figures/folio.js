import { curlFold, curlPoint } from "../lib.js";
import { $, canvas, ink, loop, still } from "../kit.js";

const PAGE = { w: 1032, h: 1376 }, PI = Math.PI; // an iPad page, in points
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const inside = (q) => q.x >= 0 && q.y >= 0 && q.x <= PAGE.w && q.y <= PAGE.h;
const across = (f, p) => (p.x - f.origin.x) * f.normal.x + (p.y - f.origin.y) * f.normal.y;
const along = (f, p, by) => ({ x: p.x + f.normal.x * by, y: p.y + f.normal.y * by });

// --- PageCurl.metal, twice: in JS for one pixel, in GLSL for all of them ---

/** Every place the paper crosses a pixel's line of sight, in the order the shader tries them. */
function layers(f, p) {
  const d = across(f, p), r = f.radius, found = [];
  const attempt = (side, s) => { const q = along(f, p, s - d); if (inside(q)) found.push({ side, s, q }); };
  if (d < r) attempt("back", d >= 0 ? r * (PI - Math.asin(d / r)) : PI * r - d);
  if (d >= 0 && d <= r) attempt("front", r * Math.asin(d / r));
  if (d < 0) attempt("front", d);
  return found;
}

const FRAGMENT = `precision highp float;
uniform vec2 size, px, origin, n; uniform float radius, active;
uniform sampler2D page, next; uniform vec3 paper, ink, back, under;
bool inside(vec2 q) { return q.x >= 0. && q.y >= 0. && q.x <= size.x && q.y <= size.y; }
vec3 look(vec2 p) {
  float d = dot(p - origin, n), pi = 3.14159265;
  if (active < .5) return mix(paper, ink, texture2D(page, p / size).r);
  if (d < radius) {
    float s = d >= 0. ? radius * (pi - asin(d / radius)) : pi * radius - d;
    vec2 q = p + n * (s - d);
    if (inside(q)) return mix(back, ink, texture2D(page, q / size).r);
  }
  if (d >= 0. && d <= radius) {
    vec2 q = p + n * (radius * asin(d / radius) - d);
    if (inside(q)) return mix(paper, ink, texture2D(page, q / size).r);
  }
  if (d < 0.) return mix(paper, ink, texture2D(page, p / size).r);
  return mix(under, ink, texture2D(next, p / size).r);
}
void main() {
  vec2 at = vec2(gl_FragCoord.x, px.y - gl_FragCoord.y), k = size / px;
  gl_FragColor = vec4((look((at + vec2(.125, .375)) * k) + look((at + vec2(-.375, .125)) * k)
    + look((at + vec2(.375, -.125)) * k) + look((at + vec2(-.125, -.375)) * k)) / 4., 1.);
}`;
const COLOURS = { paper: "paper", ink: "ink", back: "marigold", under: "green" };
const rgb = (name) => { const n = parseInt(ink(name).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

const glass = document.createElement("canvas"), gl = glass.getContext("webgl", { antialias: false });
const at = {};
if (gl) {
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }"], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  for (const name of ["size", "px", "origin", "n", "radius", "active", "page", "next", ...Object.keys(COLOURS)]) at[name] = gl.getUniformLocation(program, name);
}

/** Draws the bent page at x, y, w wide, on a 2D context. `sheets` are the photographs: this page and the next. */
function bend(c, x, y, w, f, sheets) {
  const W = sheets.page.width, H = sheets.page.height;
  if (glass.width !== W || glass.height !== H) { glass.width = W; glass.height = H; }
  if (gl && !gl.isContextLost()) {
    gl.viewport(0, 0, W, H);
    [sheets.page, sheets.next].forEach((sheet, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      if (sheet.texture) return gl.bindTexture(gl.TEXTURE_2D, sheet.texture);
      gl.bindTexture(gl.TEXTURE_2D, (sheet.texture = gl.createTexture()));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    });
    gl.uniform1i(at.page, 0); gl.uniform1i(at.next, 1);
    gl.uniform2f(at.size, PAGE.w, PAGE.h); gl.uniform2f(at.px, W, H);
    gl.uniform2f(at.origin, f.origin.x, f.origin.y); gl.uniform2f(at.n, f.normal.x, f.normal.y);
    gl.uniform1f(at.radius, f.radius); gl.uniform1f(at.active, f.active ? 1 : 0);
    for (const k in COLOURS) gl.uniform3fv(at[k], rgb(COLOURS[k]).map((v) => v / 255));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return c.drawImage(glass, x, y, w, (w * PAGE.h) / PAGE.w);
  }
  // No WebGL: the same questions, one pixel at a time.
  const slow = new OffscreenCanvas(Math.round(w), Math.round((w * PAGE.h) / PAGE.w)), sc = slow.getContext("2d");
  const read = (sheet) => { sc.clearRect(0, 0, slow.width, slow.height); sc.drawImage(sheet, 0, 0, slow.width, slow.height); return sc.getImageData(0, 0, slow.width, slow.height); };
  const page = read(sheets.page), next = read(sheets.next), out = sc.createImageData(slow.width, slow.height), k = PAGE.w / slow.width;
  const tone = Object.fromEntries(Object.entries(COLOURS).map(([key, name]) => [key, rgb(name)]));
  for (let i = 0; i < out.data.length / 4; i++) {
    const p = { x: ((i % slow.width) + 0.5) * k, y: (Math.floor(i / slow.width) + 0.5) * k };
    const hit = f.active ? layers(f, p)[0] : { side: "front", q: p }, q = hit ? hit.q : p;
    const j = clamp(Math.floor(q.y / k), 0, slow.height - 1) * slow.width + clamp(Math.floor(q.x / k), 0, slow.width - 1);
    const a = (hit ? page : next).data[j * 4] / 255, under = tone[hit ? { back: "back", front: "paper" }[hit.side] : "under"];
    for (let b = 0; b < 3; b++) out.data[i * 4 + b] = under[b] + (tone.ink[b] - under[b]) * a;
    out.data[i * 4 + 3] = 255;
  }
  sc.putImageData(out, 0, 0);
  c.drawImage(slow, x, y, w, (w * PAGE.h) / PAGE.w);
}

// --- The photographs: white text on black, so one channel says how much ink there is ---
const FACE = "Literata, Georgia, serif";
await Promise.all(["400 46px Literata", "700 96px Literata", "700 20px Anek"].map((f) => document.fonts.load(f))).catch(() => {});

function photograph(paragraphs, wide, { size, lead, top, title }) {
  const el = document.createElement("canvas"), k = wide / PAGE.w, M = 84;
  el.width = Math.round(wide); el.height = Math.round(PAGE.h * k);
  const c = el.getContext("2d");
  c.fillRect(0, 0, el.width, el.height);
  c.scale(k, k); c.fillStyle = "#fff";
  let y = top;
  if (title) { c.font = `700 96px ${FACE}`; c.fillText(title, M, y); y += 128; }
  c.font = `400 ${size}px ${FACE}`;
  for (const text of paragraphs) {
    let line = [], indent = title && text === paragraphs[0] ? 0 : size;
    if (!lead.even) indent = 0;
    const set = (last) => { // justified, like the reader's default
      const free = PAGE.w - 2 * M - indent, words = line.map((s) => c.measureText(s).width);
      const gap = last || !lead.even ? c.measureText(" ").width : (free - words.reduce((a, b) => a + b, 0)) / (line.length - 1);
      line.reduce((x, s, i) => (c.fillText(s, x, y), x + words[i] + gap), M + indent);
      y += lead.step; line = []; indent = 0;
    };
    for (const s of text.split(" ")) {
      if (line.length && c.measureText([...line, s].join(" ")).width > PAGE.w - 2 * M - indent) set(false);
      line.push(s);
    }
    set(true);
  }
  return el;
}
const FIRST = ["It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.",
  "However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered as the rightful property of some one or other of their daughters.",
  "“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?” Mr. Bennet replied that he had not."];
const SECOND = ["“But it is,” returned she; “for Mrs. Long has just been here, and she told me all about it.”", "Mr. Bennet made no answer.",
  "“Do not you want to know who has taken it?” cried his wife impatiently.", "“You want to tell me, and I have no objection to hearing it.”", "This was invitation enough.",
  "“Why, my dear, you must know, Mrs. Long says that Netherfield is taken by a young man of large fortune from the north of England; that he came down on Monday in a chaise and four to see the place, and was so much delighted with it that he agreed with Mr. Morris immediately.”"];
const BODY = { size: 47, lead: { step: 73, even: true } }, POSTER = { size: 134, lead: { step: 162 }, top: 178 };

// --- The fold from the side ---

/** Where a point `s` along the paper ends up: d across the table, z above it, and which way the paper is heading. */
function rolled(s, r) {
  if (s <= 0) return { d: s, z: 0, a: 0 };
  if (s >= PI * r) return { d: PI * r - s, z: 2 * r, a: PI };
  return { d: r * Math.sin(s / r), z: r * (1 - Math.cos(s / r)), a: s / r };
}
/** The stretch of page on the line through `p` along the normal, as distances from the fold. */
function chord(f, p) {
  let lo = -1e4, hi = 1e4;
  for (const [o, n, max] of [[p.x, f.normal.x, PAGE.w], [p.y, f.normal.y, PAGE.h]]) {
    if (Math.abs(n) < 1e-9) continue;
    const a = -o / n, b = (max - o) / n;
    lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
  }
  const d = across(f, p);
  return [lo + d, hi + d];
}
/** Draws the sheet, front and back, on top of the next page. `x0` is where the fold line sits. */
function section(c, { x0, floor, deep, k, half }, f, [s0, s1], sheet = true) {
  const X = (d) => x0 + d * k, Z = (z) => floor - half - z * k, r = f.radius;
  c.fillStyle = ink("green");
  c.fillRect(X(s0), floor, (s1 - s0) * k, deep);
  if (!sheet) return { X, Z };
  const stops = [s0];
  if (f.active) for (let i = 0; i <= 40; i++) { const s = (i / 40) * PI * r; if (s > s0 && s < s1) stops.push(s); }
  stops.push(s1);
  const edge = (by) => stops.map((s) => { const q = f.active ? rolled(s, r) : { d: s, z: 0, a: 0 }; return [X(q.d) - Math.sin(q.a) * by, Z(q.z) - Math.cos(q.a) * by]; });
  const mid = edge(0);
  for (const [by, colour] of [[-half, "marigold"], [half, "paper"]]) {
    c.fillStyle = ink(colour); c.beginPath();
    [...mid, ...edge(by).reverse()].forEach((p) => c.lineTo(...p));
    c.fill();
  }
  return { X, Z };
}
const dot = (c, x, y, r, colour = "ink") => { c.fillStyle = ink(colour); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const type = (c, text, x, y, { size = 17, align = "left", weight = 650, colour = "ink" } = {}) => { c.font = `${weight} ${size}px Anek`; c.textAlign = align; c.fillStyle = ink(colour); c.fillText(text, x, y); };

// --- Figure 1: pull the corner ---
{
  const root = $("#curl"), page = $("[data-page]", root), grip = $("[data-grip]", root), slide = $("[data-slide]", root);
  const said = $("[data-said]", root), lead = $("[data-lead]", root), go = $("[data-go]", root);
  const G = { x: PAGE.w, y: PAGE.h }, GRAB = { x: 1, y: 1 }, END = { x: -1.5, y: 1 }; // CurlPath: grab, end
  let t = 0, arc = 0.09, off = { x: 0, y: 0 }, from = 0, to = 0, f, corner, sheets, width = 0;

  const wanted = () => {
    const b = curlPoint(GRAB, END, arc, t), w = from === to ? 1 : clamp((t - to) / (from - to), 0, 1);
    return { x: b.x + off.x * w, y: b.y + off.y * w };
  };
  const drawPage = canvas(page, PAGE.h / PAGE.w, (c, w) => {
    const wide = Math.round(w * c.getTransform().a);
    if (width !== wide) { width = wide; sheets = { page: photograph(FIRST, wide, { ...BODY, top: 190, title: "Chapter I." }), next: photograph(SECOND, wide, { ...BODY, top: 122 }) }; }
    bend(c, 0, 0, w, f, sheets);
  });
  const drawSide = canvas($("[data-side]", root), (w) => (w < 480 ? 0.5 : 0.56), (c, w, h) => {
    const k = w / 1100, bent = f.active && corner.x > -1, half = w < 480 ? 5 : 8, deep = w < 480 ? 44 : 66, floor = h - deep;
    const span = bent ? chord(f, corner) : [-PAGE.w, 0], x0 = w - span[1] * k;
    const { X, Z } = section(c, { x0, floor, deep, k, half }, f, span, corner.x > -1);
    const size = w < 480 ? 16 : 19, end = bent ? rolled(span[1], f.radius) : { d: 0, z: 0 };
    const x = X(end.d), y = Z(end.z);
    type(c, "The next page, already live", w - 12, h - deep / 2 + size / 3, { size, align: "right" });
    if (corner.x > -1 && x > 6) dot(c, Math.min(x, w - 9), y, half + 3);
    if (corner.x > -1 && x > 118) type(c, "Front", Math.max(0, X(span[0])) + 2, floor - 2 * half - 9, { size });
    if (bent && X(0) - x > 60) type(c, "Back", Math.max(x, 0) + 14, y - half - 10, { size });
  });

  const draw = () => {
    const p = wanted();
    f = curlFold(PAGE, G, { x: p.x * PAGE.w, y: p.y * PAGE.h }, t);
    const s = f.active ? across(f, G) : 0, flat = Math.min(rolled(s, f.radius).d - s, 0);
    corner = f.active ? along(f, G, flat) : G;
    const pull = -flat / PAGE.w, gone = corner.x < -1, held = Math.hypot(corner.x - p.x * PAGE.w, corner.y - p.y * PAGE.h) > 2;
    grip.hidden = gone;
    grip.style.left = (corner.x / PAGE.w) * 100 + "%"; grip.style.top = (corner.y / PAGE.h) * 100 + "%";
    slide.value = t * 100;
    slide.setAttribute("aria-valuetext", Math.round(t * 100) + "% turned");
    lead.textContent = gone ? "Turned" : pull < 0.004 ? "Flat" : Math.round(pull * 100) + "%";
    said.textContent = gone ? "The photograph has passed the spine. What is left is the live page."
      : pull < 0.004 ? "Pull the corner, or move the slider."
      : "of a page width pulled. " + (held ? "The spine is holding it: paper does not stretch."
        : pull < 0.09 * PI ? "The roll is still growing with the pull." : "The roll is at full size, and stays there.");
    go.textContent = gone ? "Put the page back" : "Let go";
    go.disabled = pull < 0.004 && !gone;
    drawPage(); drawSide();
  };
  const hold = (x, y) => { // CurlPath.follow: pin the path to the lifted point
    spring.stop();
    const p = { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
    arc = 0; t = (GRAB.x - p.x) / 2.5;
    const b = curlPoint(GRAB, END, arc, t);
    off = { x: p.x - b.x, y: p.y - b.y }; from = to = t;
    draw();
  };
  const rest = () => { if (t === 0) { arc = 0.09; off = { x: 0, y: 0 }; from = to = 0; } };

  // Critically damped, like the app's spring with no bounce: 0.411 s for a whole turn.
  let clock = 0, start = 0;
  const spring = loop(page, (dt) => {
    clock += dt;
    const all = Math.abs(to - start), w = (2 * PI) / Math.max(0.22, 0.411 * Math.sqrt(all)), left = all * Math.exp(-w * clock) * (1 + w * clock);
    t = left < 0.001 ? to : to - Math.sign(to - start) * left;
    rest(); draw();
    return t !== to;
  });
  go.addEventListener("click", () => {
    if (corner.x < -1) { spring.stop(); t = 0; rest(); return draw(); }
    // In the app a slow release finishes the turn after 0.33 of 0.85 of a width, and the corner moves 1.5 times the finger.
    from = start = t; to = wanted().x < 1 - 0.33 * 0.85 * 1.5 ? 1 : 0; clock = 0;
    if (from === to) return;
    if (still.matches) { t = to; rest(); draw(); } else spring.start();
  });
  slide.addEventListener("input", () => { spring.stop(); t = slide.value / 100; to = from && t < from ? 0 : 1; rest(); draw(); });

  let drag = null;
  for (const el of [grip, page]) {
    el.addEventListener("pointerdown", (e) => {
      if (corner.x < -1 || e.button) return;
      el.setPointerCapture(e.pointerId);
      drag = { x: corner.x / PAGE.w - e.clientX / page.clientWidth, y: corner.y / PAGE.h - e.clientY / page.clientHeight };
    });
    el.addEventListener("pointermove", (e) => { if (drag) hold(drag.x + e.clientX / page.clientWidth, drag.y + e.clientY / page.clientHeight); });
    for (const end of ["pointerup", "pointercancel"]) el.addEventListener(end, () => { drag = null; });
  }
  grip.addEventListener("keydown", (e) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!by) return;
    e.preventDefault();
    hold(corner.x / PAGE.w + by[0] * 0.03, corner.y / PAGE.h + by[1] * 0.03);
  });
  hold(0.4, 0.79); // a useful still: a corner on its way
}

// --- Figure 2: one pixel, three views ---
{
  const root = $("#pixel"), el = $("[data-views]", root), slide = $("[data-slide]", root), said = $("[data-said]", root);
  const f = curlFold(PAGE, { x: PAGE.w, y: PAGE.h }, { x: 0.2 * PAGE.w, y: 0.74 * PAGE.h }, 0.32);
  const p = { x: 0, y: 0.65 * PAGE.h };
  let sheets, width = 0;
  const plan = (w) => {
    const wide = w >= 760, gap = wide ? 26 : 14, pw = wide ? w * 0.315 : (w - gap) / 2, ph = (pw * PAGE.h) / PAGE.w, top = wide ? 36 : 28;
    const box = wide ? { x: 2 * (pw + gap) + 14, y: top, w: w - 2 * (pw + gap) - 14, h: ph } : { x: 0, y: top + ph + 44, w, h: 190 };
    return { wide, gap, pw, ph, top, box, h: box.y + box.h };
  };
  const tag = (c, text, x, y, L, R) => {
    c.font = "650 16px Anek";
    const w = c.measureText(text).width + 16;
    x = clamp(x - w / 2, L, R - w);
    c.fillStyle = ink("ink"); c.fillRect(x, y, w, 26);
    type(c, text, x + 8, y + 18.5, { size: 16, colour: "paper" });
  };
  const mark = (c, x, y) => { dot(c, x, y, 13, "pink"); dot(c, x, y, 5); };
  const redraw = canvas(el, (w) => plan(w).h / w, (c, w) => {
    const { wide, gap, pw, ph, top, box } = plan(w), k = pw / PAGE.w, size = wide ? 20 : 17, x2 = pw + gap;
    const px = Math.round(pw * c.getTransform().a);
    if (width !== px) { width = px; sheets = { page: photograph([FIRST[0]], px, POSTER), next: photograph([], px, POSTER) }; }
    type(c, "On screen", 0, top - 12, { size, weight: 750 });
    type(c, "The photograph", x2, top - 12, { size, weight: 750 });
    type(c, "From the side", box.x, box.y - 12, { size, weight: 750 });
    bend(c, 0, top, pw, f, sheets);
    bend(c, x2, top, pw, { origin: { x: 0, y: 0 }, normal: { x: 1, y: 0 }, radius: 1, active: false }, sheets);

    const found = layers(f, p), [seen, hidden] = found, d = across(f, p);
    if (seen) {
      const q = [x2 + seen.q.x * k, top + seen.q.y * k], o = [x2 + p.x * k, top + p.y * k];
      c.strokeStyle = ink("ink"); c.lineWidth = 4; c.beginPath(); c.moveTo(...o); c.lineTo(...q); c.stroke();
      dot(c, ...o, 5); mark(c, ...q);
      tag(c, "read here", q[0], q[1] + (q[1] > top + ph - 50 ? -46 : 20), x2, x2 + pw);
    }
    mark(c, p.x * k, top + p.y * k);
    tag(c, "this pixel", p.x * k, top + p.y * k + (p.y * k > ph - 50 ? -46 : 20), 0, pw);

    const deep = wide ? 58 : 36, half = wide ? 6 : 5, kk = box.w / 1240, floor = box.y + box.h - deep;
    const { X, Z } = section(c, { x0: box.x + box.w * 0.6, floor, deep, k: kk, half }, f, chord(f, p));
    const z = seen ? Z(rolled(seen.s, f.radius).z) : floor, x = X(d);
    c.strokeStyle = ink("ink"); c.lineWidth = 4; c.beginPath(); c.moveTo(x, box.y + 14); c.lineTo(x, z); c.stroke();
    mark(c, x, box.y + 14);
    if (hidden) dot(c, x, Z(rolled(hidden.s, f.radius).z), 5);
    mark(c, x, z);
    const right = x > box.x + box.w - 120;
    type(c, "line of sight", x + (right ? -20 : 20), box.y + 20, { size: 16, align: right ? "right" : "left" });
  });
  const say = () => {
    const [seen, hidden] = layers(f, p), far = seen && Math.round(Math.hypot(seen.q.x - p.x, seen.q.y - p.y));
    said.textContent = !seen ? "Nothing here lands inside the photograph, so the pixel is left clear and the live page shows through."
      : seen.side === "back" ? `The back of the page wins. Its colour comes from a point ${far} points away on the photograph.` + (hidden ? " The front is under it, and is never looked up." : "")
      : far ? `The front of the page, on its way up the roll. The source is ${far} points away.` : "Flat paper. The pixel reads the spot directly under it.";
    slide.value = (p.x / PAGE.w) * 100;
    slide.setAttribute("aria-valuetext", Math.round(slide.value) + "% across the page");
    redraw();
  };
  slide.addEventListener("input", () => { p.x = (slide.value / 100) * PAGE.w; say(); });
  let down = false;
  const move = (e) => {
    const b = el.getBoundingClientRect(), { pw, top } = plan(b.width), k = PAGE.w / pw;
    p.x = clamp((e.clientX - b.left) * k, 0, PAGE.w); p.y = clamp((e.clientY - b.top - top) * k, 0, PAGE.h);
    say();
  };
  el.addEventListener("pointerdown", (e) => {
    const b = el.getBoundingClientRect(), { pw, ph, top } = plan(b.width);
    if (e.clientX - b.left > pw || e.clientY - b.top > top + ph) return;
    down = true; el.setPointerCapture(e.pointerId); move(e);
  });
  el.addEventListener("pointermove", (e) => { if (down) move(e); });
  for (const end of ["pointerup", "pointercancel"]) el.addEventListener(end, () => { down = false; });
  p.x = 0.44 * PAGE.w;
  say();
}

// --- Figure 3: the same pull, with and without the shift ---
const row = (w) => {
  const small = w < 600, k = w / PAGE.w, half = small ? 5 : 9, deep = small ? 26 : 40, head = small ? 40 : 52;
  return { small, k, half, deep, head, tall: head + 0.18 * PAGE.w * k + 4 * half + deep, gap: small ? 26 : 40 };
};
canvas($("#shift [data-both]"), (w) => (2 * row(w).tall + row(w).gap) / w, (c, w) => {
  const { small, k, half, deep, tall, gap } = row(w), size = small ? 17 : 22;
  const G = { x: PAGE.w, y: 0.5 * PAGE.h }, pull = 0.62 * PAGE.w, target = w - pull * k;
  const good = curlFold(PAGE, G, { x: G.x - pull, y: G.y }, 0.25), bad = { ...good, origin: { x: G.x - pull / 2, y: G.y } };
  [[bad, "Fold on the halfway line", "292 points short"], [good, "Fold moved back 146 points", "on target"]].forEach(([f, name, how], i) => {
    const span = chord(f, G), top = i * (tall + gap), floor = top + tall - deep;
    const { X, Z } = section(c, { x0: w - span[1] * k, floor, deep, k, half }, f, span);
    const x = X(rolled(span[1], f.radius).d), y = Z(2 * f.radius);
    c.fillStyle = ink("ink"); c.fillRect(target - 2, y - half - 8, 4, floor - y - half + 8);
    c.fillRect(target, y - 2, x - target, 4);
    dot(c, x, y, half + 4);
    type(c, name, 0, top + size, { size, weight: 750 });
    type(c, how, target + (small ? 9 : 14), (y + floor) / 2 + size / 3 - half / 2, { size: small ? 15 : size });
  });
});
