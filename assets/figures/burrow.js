import { $, canvas, ink } from "../kit.js";

// --- The registry, ported from Burrow's src/engines/*/pairs.ts. 1,010 pairs. ---
const list = (s) => s.split(" ");
const RAW = list("dng cr2 cr3 nef arw orf raf rw2 pef srw");
const PICTURE_OUT = list("jpg png webp avif jxl gif tiff bmp ico tga psd qoi jp2 exr hdr dds pcx ppm");
const PICTURE_IN = [...PICTURE_OUT, "heic", "xcf", "svg", ...RAW];
const TEXT = list("docx odt rtf txt latex rst org asciidoc typst ipynb mediawiki textile docbook epub fb2 md html");
const WORD = ["docx", "odt", "rtf"], SHEET = ["xlsx", "xls", "ods"], TREE = ["json", "yaml", "toml", "xml"];
const TABLE_IN = [...SHEET, ...list("csv tsv json ndjson html")], TABLE_OUT = [...TABLE_IN, "md", "sql"];
const PHOTO = ["heic", "avif", "jxl", "jp2", ...RAW]; // camera photos go through JPG: as PNG, the PDF is huge
const PAIRS = new Map();
const add = (from, to, ...engines) => PAIRS.set(from + ">" + to, engines);
const each = (from, to, skip, engine) => from.forEach((f) => to.forEach((t) => f !== t && !skip(f, t) && add(f, t, engine)));
const both = (set) => (f, t) => set.includes(f) && set.includes(t);

each(TABLE_IN, TABLE_OUT, (f, t) => both(TREE)(f, t) || both(SHEET)(f, t) || (f === "html" && t === "md"), "data");
each(TREE, TREE, () => false, "data");
each([...TEXT, "opml"], [...TEXT, "pptx"], both(WORD), "docs");
["docx", "epub", "md", "html"].forEach((t) => add("pdf", t, "docs"));
each(PICTURE_IN, PICTURE_OUT, () => false, "image");
PICTURE_IN.slice(2).forEach((f) => add(f, "pdf", "image", "pdf"));
PICTURE_OUT.slice(2).forEach((t) => add("pdf", t, "pdf", "image"));
for (const g of [["doc", ...WORD], SHEET, ["ppt", "pptx", "odp"]]) each(g, [...g, "pdf"], () => false, "office");
["html", "txt", "csv"].forEach((f) => add(f, "pdf", "office"));
add("md", "pdf", "docs", "office");
["jpg", "png", "txt"].forEach((t) => add("pdf", t, "pdf"));
["jpg", "png"].forEach((f) => add(f, "pdf", "pdf"));
const via = (from, to) => (from === "md" ? "html" : PHOTO.includes(from) ? "jpg" : "png");

const NAME = { jpg: "JPG", webp: "WebP", jxl: "JPEG XL", jp2: "JPEG 2000", exr: "OpenEXR", docx: "Word", doc: "Word 97", xlsx: "Excel", xls: "Excel 97", pptx: "PowerPoint", ppt: "PowerPoint 97",
  md: "Markdown", txt: "Plain text", latex: "LaTeX", rst: "reStructuredText", org: "Org", asciidoc: "AsciiDoc", typst: "Typst", ipynb: "Jupyter notebook", mediawiki: "MediaWiki", textile: "Textile", docbook: "DocBook", fb2: "FictionBook" };
const name = (id) => NAME[id] ?? id.toUpperCase();
const ENGINE = {
  image: ["ImageMagick", "green"], docs: ["pandoc", "marigold", "17 MB, fetched once"], data: ["SheetJS and friends", "blue"],
  office: ["LibreOffice", "ink", "78 MB, fetched once"], pdf: ["PDF.js and pdf-lib", "paper"],
};

{
  const root = $("#routes"), chart = $("[data-map]", root), said = $("[data-said]", root), legs = $("[data-legs]", root);
  const from = $("[data-from-format]", root), to = $("[data-to-format]", root);
  const text = [...list("odp ppt pptx doc"), "opml", ...TEXT], sheets = [...SHEET, ...list("csv tsv json ndjson xml yaml toml sql")];
  const has = (side) => (id) => [...PAIRS.keys()].some((k) => k.split(">")[side] === id);
  const order = ["pdf", ...PICTURE_IN, ...text, ...sheets], X = order.filter(has(0)), Y = order.filter(has(1));
  for (const [el, ids] of [[from, X], [to, Y]]) el.innerHTML = ids.map((id) => `<option value="${id}">${name(id)}</option>`).join("");
  // PDF is where most two-step routes start or end, so its row and column are drawn three times as wide.
  const place = (ids) => { let at = 0; return ids.map((id) => { const p = [at, id === "pdf" ? 3 : 1]; at += p[1]; return p; }); };
  const px = place(X), py = place(Y), wide = X.length + 2, tall = Y.length + 2;
  let box = [];
  const redraw = canvas(chart, tall / wide + 0.05, (c, w, h) => {
    const L = 24, T = 24, sx = (w - L) / wide, sy = (h - T) / tall, x = (i) => L + i * sx, y = (j) => T + j * sy;
    box = [L, T, sx, sy];
    X.forEach((f, i) => Y.forEach((t, j) => {
      const e = PAIRS.get(f + ">" + t);
      if (!e) return;
      const a = Math.floor(x(px[i][0])), b = Math.floor(y(py[j][0])), r = Math.floor(x(px[i][0] + px[i][1])), d = Math.floor(y(py[j][0] + py[j][1]));
      c.fillStyle = ink(ENGINE[e[0]][1]); c.fillRect(a, b, r - a, d - b);
      if (!e[1]) return;
      c.fillStyle = ink(ENGINE[e[1]][1]);
      if (t === "pdf") c.fillRect(a, Math.round((b + d) / 2), r - a, d - Math.round((b + d) / 2));
      else c.fillRect(Math.round((a + r) / 2), b, r - Math.round((a + r) / 2), d - b);
    }));
    c.fillStyle = ink("ink"); c.font = "700 16px Anek"; c.textBaseline = "middle";
    const head = (s, i, ids, p, side) => { const at = p[ids.indexOf(i)][0]; c.save(); if (side) { c.translate(10, y(at)); c.rotate(-Math.PI / 2); c.textAlign = "right"; c.fillText(s, 0, 0); } else { c.textAlign = "left"; c.fillText(s, x(at), 11); } c.restore(); };
    [["Pictures", "jpg"], ["RAW", "dng"], ["Documents", "odp"], ["Tables", "xlsx"]].forEach(([s, i]) => head(s, i, X, px));
    [["Pictures", "jpg"], ["Documents", "odp"], ["Tables", "xlsx"]].forEach(([s, i]) => head(s, i, Y, py, true));
    c.textAlign = "left"; c.font = `750 ${w < 500 ? 16 : 25}px Anek`;
    const on = (s, i, j, dx = 0.6) => c.fillText(s, x(px[X.indexOf(i)][0] + dx), y(py[Y.indexOf(j)][0]) + (w < 500 ? 12 : 20));
    on("ImageMagick", "jp2", "png"); on("LibreOffice", "odp", "jpg"); on("pandoc", "asciidoc", "rtf"); on("SheetJS", "xls", "json", w < 500 ? -0.6 : 0.6);
    // The chosen crossing
    const i = X.indexOf(from.value), j = Y.indexOf(to.value), cx = x(px[i][0] + px[i][1] / 2), cy = y(py[j][0] + py[j][1] / 2), R = w < 500 ? 9 : 12;
    for (const [r, k] of [[R + 5, "paper"], [R, "ink"], [R - 5, "pink"]]) { c.fillStyle = ink(k); c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); }
  });
  const say = () => {
    const f = from.value, t = to.value, e = PAIRS.get(f + ">" + t), mid = e?.[1] && via(f === "pdf" ? "" : f, t);
    const steps = !e ? [] : e[1] ? [[f, mid], [mid, t]] : [[f, t]];
    legs.innerHTML = steps.map(([a, b], k) => { const [n, colour, size] = ENGINE[e[k]]; return `<div style="flex:1 1 0;min-width:0;padding:1.1rem 1.1rem 1rem;background:var(--${colour});color:var(--${colour === "ink" ? "paper" : "ink"})"><b style="display:block;font-size:1.55rem;line-height:1;font-weight:750">${n}</b><span style="display:block;margin-top:.4rem">${name(a)} to ${name(b)}${size ? `<br>${size}` : ""}</span></div>`; }).join("");
    said.textContent = f === t ? `It is ${name(f)} already.` : !e ? `No route from ${name(f)} to ${name(t)}. Burrow does not offer it.` : e[1] ? `${name(f)} to ${name(t)} takes two engines, with ${name(mid)} passed between them.` : `${name(f)} to ${name(t)} takes one engine.`;
    root.querySelectorAll("[data-pair]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.pair === f + ">" + t));
    redraw();
  };
  const pick = (f, t) => { from.value = f; to.value = t; say(); };
  root.querySelectorAll("[data-pair]").forEach((b) => b.addEventListener("click", () => pick(...b.dataset.pair.split(">"))));
  from.addEventListener("change", say); to.addEventListener("change", say);
  chart.addEventListener("click", (ev) => {
    const r = chart.getBoundingClientRect(), [L, T, sx, sy] = box, u = (ev.clientX - r.left - L) / sx, v = (ev.clientY - r.top - T) / sy;
    const hit = (p, a) => p.findIndex(([s, n]) => a >= s && a < s + n), i = hit(px, u), j = hit(py, v);
    if (i >= 0 && j >= 0) pick(X[i], Y[j]);
  });
  pick("md", "pdf");
  if (PAIRS.size !== 1010) console.error("Burrow has 1,010 pairs, this map has " + PAIRS.size);
}

// --- How long an engine lives: runner.ts, with the start and conversion times from the Chromium trial ---
{
  const START = 4.4, WORK = 0.4, IDLE = 60, END = 150;
  const root = $("#idle"), slide = $("[data-slide]", root);
  /** The engine's life as [from, to, state], for two files `gap` seconds apart. */
  const life = (gap, keep) => {
    const done = START + WORK, again = done + gap, warm = gap < keep;
    const first = [[0, START, "start"], [START, done, "work"], [done, done + Math.min(gap, keep), "idle"]];
    const ready = again + (warm ? 0 : START), out = ready + WORK;
    return { wait: out - again, spans: [...first, ...(warm ? [] : [[again, ready, "start"]]), [ready, out, "work"], [out, out + keep, "idle"]] };
  };
  const redraw = canvas($("[data-chart]", root), (w) => (w < 500 ? 0.86 : 0.42), (c, w, h) => {
    const gap = +slide.value, x = (s) => (s / END) * w, bar = (h - 34) / 2 - 34;
    const TINT = { start: "marigold", work: "ink", idle: "green" };
    [["Reports 4 GB or more, or nothing", IDLE], ["Reports less than 4 GB", 0]].forEach(([label, keep], r) => {
      const top = r * (bar + 34) + 30;
      c.fillStyle = ink("ink"); c.font = "700 17px Anek"; c.textAlign = "left"; c.fillText(label, 0, top - 9);
      const { spans } = life(gap, keep);
      c.fillStyle = ink("paper"); c.fillRect(0, top, w, bar);
      for (const [a, b, k] of spans) if (b > a) {
        const left = x(a), size = Math.max(k === "work" ? 5 : 0, x(Math.min(END, b)) - left);
        c.fillStyle = ink(TINT[k]); c.fillRect(left, top, size, bar);
        if (k === "idle" && size > 90) { c.fillStyle = ink("ink"); c.font = "600 16px Anek"; c.fillText(size > 170 ? "Idle, holding memory" : "Idle", left + 12, top + bar / 2 + 5); }
      }
      if (!keep && x(gap) > 70) { c.fillStyle = ink("ink"); c.font = "600 16px Anek"; c.fillText("Stopped", x(START + WORK) + 14, top + bar / 2 + 5); }
    });
    c.fillStyle = ink("ink"); c.font = "600 15px Anek";
    [0, 30, 60, 90, 120].forEach((s) => { c.textAlign = s ? "center" : "left"; c.fillText(s ? s + " s" : "0", x(s), h - 8); });
  });
  const say = () => {
    const gap = +slide.value, [roomy, small] = [IDLE, 0].map((k) => life(gap, k).wait.toFixed(1));
    $("[data-gap]", root).textContent = gap + " seconds";
    $("[data-lead]", root).textContent = `${roomy} s`;
    $("[data-said]", root).textContent = `for the second file when LibreOffice ${gap < IDLE ? "is still running" : "was stopped after 60 idle seconds and has to start again"}. A device that reports less than 4 GB waits ${small} s either way.`;
    slide.setAttribute("aria-valuetext", gap + " seconds");
    redraw();
  };
  slide.addEventListener("input", say);
  say();
}
