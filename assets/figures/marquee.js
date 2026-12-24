import * as G from "../geo.js";
import { $, still } from "../kit.js";

const press = (root, key, value) => root.querySelectorAll(`[data-${key}]`).forEach((b) => b.setAttribute("aria-pressed", b.dataset[key] === value));

// --- The tunnel. Queue: send() and run() in Outbox.swift. Server: addFilmPlay and removeClientPlay, or the 2021 route. ---
{
  const root = $("#tunnel"), COLOURS = ["pink", "green"];
  const said = $("[data-said]", root), wire = $(".wire", root);
  let queue, rows, tries, last, made, signal, server;

  const serve = (item) => {
    const at = rows.findIndex((r) => server === "2021" || r.id === item.id); // 2021 can only match the film
    if (item.undo) return at < 0 ? "nothing to remove" : (rows.splice(at, 1), "removed");
    if (server === "2026" && at >= 0) return "already saved";
    rows.push({ ...item, fresh: true });
    return "saved";
  };
  // In order, one at a time, stopping at the first that gets no answer.
  const flush = () => {
    tries = [];
    for (const item of [...queue]) {
      if (signal === "none") { tries.push({ item }); break; }
      tries.push({ item, reply: serve(item), lost: signal === "lost" });
      if (signal === "lost") { item.mayHaveArrived = true; break; }
      queue.shift();
    }
  };
  const send = (item) => {
    const at = item.undo ? queue.findIndex((q) => q.id === item.id && !q.undo) : -1;
    if (at >= 0 && !queue[at].mayHaveArrived) { queue.splice(at, 1); tries = []; return "The log never left, so undo cancelled it on the phone. Nothing was sent."; }
    queue.push(item);
    flush();
  };
  const log = () => {
    last = { id: crypto.randomUUID().slice(0, 8), colour: COLOURS[made++ % 2], at: new Date().toLocaleTimeString("en-CA") };
    return send({ ...last });
  };

  const tell = () => {
    const t = tries.at(-1), n = rows.length, diary = `The diary has ${n || "no"} ${n === 1 ? "entry" : "entries"}.`;
    if (!t) return diary;
    const what = t.item.undo ? "undo" : "log";
    if (!t.reply) return `No signal. The ${what} is safe on the phone. ${diary}`;
    if (t.lost) return `The server got the ${what}, but its reply was lost, so the phone will send it again. ${diary}`;
    return { saved: "The log was saved.", removed: "The undo removed one watch.", "already saved": "The server knew this id and added nothing.", "nothing to remove": "That watch was already gone, so nothing else was removed." }[t.reply] + " The phone takes it off its queue. " + diary;
  };
  const tile = (cls, a, b) => `<div class="tile ${cls}"><b>${a}</b><span>${b}</span></div>`;
  const draw = (message, quiet) => {
    $("[data-phone]", root).innerHTML = queue.map((q) => tile(q.undo ? "blue" : q.colour, q.undo ? "Undo" : "Past Lives", `${q.id}<br>${q.mayHaveArrived ? "may have arrived" : "not sent yet"}`)).join("") || "<p>Nothing waiting.</p>";
    $("[data-wire]", root).innerHTML = tries.map((t) => `<div class="bar ${t.item.undo ? "blue" : t.item.colour}${t.reply ? "" : " short"}">${t.item.undo ? "Undo" : "Log"} ${t.item.id}${t.reply ? "" : ", stuck"}</div>`
      + (t.reply ? `<div class="bar back marigold${t.lost ? " short" : ""}">${t.lost ? "reply lost" : t.reply}</div>` : "")).join("") || "<p>Nothing sent.</p>";
    $("[data-diary]", root).innerHTML = rows.map((r) => (server === "2021" ? tile("plain", "Past Lives", "no date<br>no id") : tile(r.colour, "Past Lives", `${r.id}<br>${r.at}`))).join("") || "<p>No watches.</p>";
    said.textContent = message || tell();
    press(root, "signal", signal); press(root, "server", server);
    $("[data-log]", root).disabled = queue.length > 2 || rows.length > 4;
    $("[data-again]", root).disabled = !queue.length || rows.length > 4;
    $("[data-undo]", root).disabled = !last;
    if (!quiet && !still.matches) {
      const show = (el, from, delay) => el.animate([{ clipPath: from }, { clipPath: "inset(0)" }], { duration: 320, delay, easing: "ease-out", fill: "backwards" });
      root.querySelectorAll(".bar").forEach((b, i) => show(b, b.matches(".back") ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)", i * 320));
      rows.forEach((r, i) => r.fresh && show($("[data-diary]", root).children[i], "inset(0 100% 0 0)", 260));
    }
    rows.forEach((r) => (r.fresh = false));
  };
  const reset = () => { queue = []; rows = []; tries = []; last = null; made = 0; };
  const on = (sel, act) => root.querySelectorAll(sel).forEach((b) => b.addEventListener("click", () => draw(act(b))));
  const start = () => { reset(); signal = "lost"; log(); }; // a useful still: saved, but the phone does not know
  on("[data-log]", log);
  on("[data-again]", flush);
  on("[data-undo]", () => { const item = { ...last, undo: true }; last = null; return send(item); });
  on("[data-reset]", start);
  on("[data-signal]", (b) => { signal = b.dataset.signal; if (signal === "works" && queue.length) flush(); else return { works: "Signal is back.", lost: "Requests will arrive, but replies will not.", none: "Nothing gets through now." }[signal]; });
  on("[data-server]", (b) => { server = b.dataset.server; start(); });
  server = "2026"; start(); draw("", true);

  // The wire's edges wander like every other border here.
  const warp = G.makeWarp(0.5), sway = (k, s) => Math.max(0, Math.min(22, 11 + (warp(k * 22 + s, s)[0] - k * 22 - s) * 0.8));
  let wide = 0;
  new ResizeObserver(() => {
    const upright = innerWidth > 859, w = wire.clientWidth, h = wire.clientHeight, long = upright ? h : w;
    if (wide === w * 1e4 + h) return;
    wide = w * 1e4 + h;
    const ks = Array.from({ length: Math.ceil(long / 14) + 1 }, (_, k) => k), pt = (a, b) => (upright ? `${b}px ${a}px` : `${a}px ${b}px`);
    wire.style.clipPath = `polygon(${[...ks.map((k) => pt(k * 14, sway(k, 90).toFixed(1))), ...ks.reverse().map((k) => pt(k * 14, ((upright ? w : h) - sway(k, 700)).toFixed(1)))].join(",")})`;
  }).observe(wire);
}

// White text only where it has more contrast than ink (WCAG relative luminance).
const dark = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0) < 0.18;

// --- Sorting by colour, ported from PosterColour.swift. Colours are its output for each poster; swatches are data, so not our four. ---
{
  const DATA = [
  "Arcane#9F3166", "Drive#7F244E", "Anora#B85F60", "Blue Eye Samurai#D23825", "Pulp Fiction#CB291B", "In the Mood for Love#B62C28", "Her#B9173A",
  "Blade Runner 2049#AD1F0D", "Shōgun#A21211", "Lady Bird#813B2E", "Atlanta#811508", "Oppenheimer#6E1B0C", "Better Call Saul#740D1C",
  "Midsommar#CE8357", "Everything Everywhere All at Once#B6724F", "Challengers#9F694A", "Fleabag#A65D37", "Dune: Part Two#F09A32",
  "Knives Out#AC891C", "Mad Max: Fury Road#A88322", "Andor#8E6236", "The Shining#F3D503", "The Pitt#D2B63D", "Breaking Bad#8A8522",
  "Frieren: Beyond Journey's End#A6D47F", "Parasite#4B8755", "Amélie#057232", "Barbie#34C2FB", "Your Name.#35ACDF",
  "Spider-Man: Into the Spider-Verse#628FBF", "Call Me by Your Name#0268B4", "Spirited Away#056090", "Nope#0B2D66", "The Bear#0F2457",
  "Moonlight#542659", "La La Land#2E1380", "The Substance#C4C0C4", "Chernobyl#9FACA3", "Aftersun#92A096", "Slow Horses#989A92", "Poor Things#96999C",
  "Severance#5F94AA", "Twin Peaks#978774", "The Grand Budapest Hotel#907C72", "Get Out#7A7A7A", "Interstellar#767877", "Mad Men#7D7474",
  "Conclave#6A6664", "Past Lives#5E5A53", "Arrival#63594A", "Dark#575547", "Ripley#474845", "The Dark Knight#2A3D4D", "Inception#263945",
  "The Last of Us#353631", "Succession#3A2C27", "Perfect Days#312C2C", "Portrait of a Lady on Fire#241B14", "Whiplash#161418", "Alien#0C0E0A",
  ].map((s, i) => ({ title: s.slice(0, -7), hex: s.slice(-7), shuffled: (i * 37) % 60 }));
  const linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lch = (hex) => {
    const [r, g, b] = [1, 3, 5].map((k) => linear(parseInt(hex.slice(k, k + 2), 16))), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    const A = 500 * (x - y), B = 200 * (y - z);
    return { light: 116 * y - 16, strength: Math.hypot(A, B), hue: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
  };
  const root = $("#wall"), grid = $(".swatches", root), slide = $("[data-slide]", root);
  let order = "marquee", faint = 28, here;
  const KEY = {
    shuffled: (d) => d.shuffled,
    hue: (d) => d.hue,
    marquee: (d) => (d.strength < faint ? 1000 - d.light : Math.round(((d.hue + 18) % 360) / 24) * 10 + (100 - d.light) / 20),
  };
  for (const d of DATA) {
    Object.assign(d, lch(d.hex));
    d.el = document.createElement("button");
    d.el.type = "button"; d.el.textContent = d.title; d.el.className = d.title.length > 9 ? "long" : "";
    d.el.setAttribute("aria-label", d.title);
    d.el.style.cssText = `background:${d.hex};color:${dark(d.hex) ? "#FFFFFF" : "#0E0E0E"}`; // the swatch does not change in dark mode, so neither may its text
    d.el.addEventListener("click", () => pick(d));
  }
  const pick = (d) => {
    here = d;
    for (const o of DATA) { o.el.tabIndex = o === d ? 0 : -1; o.el.setAttribute("aria-current", o === d); }
    const s = d.strength.toFixed(1), h = Math.round(d.hue);
    said(`${d.title}: strength ${s}, hue ${h} degrees. ` + (order === "shuffled" ? "Not sorted yet." : order === "hue" ? "Placed by hue alone, however weak the colour." : d.strength < faint ? `Under ${faint}, so it sorts with the greys, by lightness.` : `Strong enough to sort by hue.`));
  };
  const said = (text) => { $("[data-said]", root).textContent = text; };
  const sort = (glide) => {
    const from = DATA.map((d) => d.el.getBoundingClientRect());
    grid.append(...[...DATA].sort((a, b) => KEY[order](a) - KEY[order](b)).map((d) => d.el));
    if (glide && !still.matches) DATA.forEach((d, i) => {
      const to = d.el.getBoundingClientRect(), x = from[i].left - to.left, y = from[i].top - to.top;
      if (x || y) d.el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 500, delay: (i * 37) % 110, easing: "cubic-bezier(.3, 0, .1, 1)", fill: "backwards" });
    });
    press(root, "order", order);
    $("[data-faint]", root).textContent = `Grey below strength ${faint}`;
    pick(here || DATA.find((d) => d.title === "Severance"));
  };
  grid.addEventListener("keydown", (e) => {
    const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length, by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    const next = by && grid.children[[...grid.children].indexOf(here.el) + by];
    if (by) e.preventDefault();
    if (next) { pick(DATA.find((d) => d.el === next)); next.focus(); }
  });
  root.querySelectorAll("[data-order]").forEach((b) => b.addEventListener("click", () => { order = b.dataset.order; sort(true); }));
  slide.addEventListener("input", () => { faint = +slide.value; order = "marquee"; sort(true); });
  sort();
}
