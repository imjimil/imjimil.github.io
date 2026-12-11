// Small working models of each project's core idea. Each mounts on markup that already makes sense without it.
import { rrf, processRating, freshReview, firstFit, cbip, chunkCount } from "./lib.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = new Intl.NumberFormat("en");
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const bytes = (n) => n < 1024 ? `${n} bytes` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;

export function mountInstruments(root = document) {
  root.querySelectorAll(".chunker").forEach(mountChunker);
  root.querySelectorAll("[data-graph]").forEach(mountGraph);
  root.querySelectorAll("[data-rrf]").forEach(mountRRF);
  root.querySelectorAll("[data-sm2]").forEach(mountSM2);
}

// ---------- TransDrop: slicing a file into 64 KB chunks, with the channel's backpressure ----------

const CHUNK = 64 * 1024, HIGH_WATER = 8 << 20, LOW_WATER = 1 << 20; // values from transdrop src/net
const MAX_CELLS = 256, READ_LIMIT = 1 << 30;

function mountChunker(fig) {
  const drop = fig.querySelector(".drop"), input = fig.querySelector("input"), cellsBox = fig.querySelector(".cells"), readout = fig.querySelector(".readout");
  const live = el("span", { className: "progress" });
  live.setAttribute("aria-hidden", "true"); // per-frame numbers; the final sentence is announced instead
  let run = 0;

  const take = (file) => file && send(file, ++run);
  input.addEventListener("change", () => take(input.files[0]));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); take(e.dataTransfer.files[0]); });

  async function send(file, id) {
    const total = chunkCount(file.size);
    const name = file.name.length > 40 ? file.name.slice(0, 37) + "…" : file.name;
    if (total === 0) {
      cellsBox.replaceChildren();
      readout.textContent = `${name} is empty: no chunks at all. TransDrop still announces its name and size, and the other side writes an empty file.`;
      return;
    }
    const cells = Math.min(total, MAX_CELLS), per = Math.ceil(total / cells);
    cellsBox.replaceChildren(...Array.from({ length: Math.ceil(total / per) }, () => document.createElement("i")));
    const nodes = cellsBox.children;
    const intro = `${name}, ${bytes(file.size)}: ${fmt.format(total)} chunk${total === 1 ? "" : "s"} of 64 KB${per > 1 ? `, ${fmt.format(per)} to a square` : ""}.`;
    if (file.size > READ_LIMIT) {
      readout.textContent = `${intro} TransDrop would stream a file this big straight to disk on Chrome and Edge. Too big to replay here.`;
      return;
    }
    readout.textContent = intro;
    readout.append(live);

    // The "network" drains at a rate that makes any file take one to six seconds to watch.
    const rate = file.size / Math.min(6, Math.max(1.2, file.size / (40 << 20)));
    let read = 0, sent = 0, buffered = 0, paused = false, last = performance.now(), maxBuffered = 0;
    const paint = () => {
      for (let i = 0; i < nodes.length; i++) {
        const c = Math.min(total, (i + 1) * per);
        nodes[i].className = c <= sent / CHUNK ? "sent" : c <= read ? "queued" : "";
      }
      live.textContent = ` Read ${fmt.format(read)}, delivered ${fmt.format(Math.floor(sent / CHUNK))}. ${paused ? "Buffer over 8 MB: reading paused until it drains below 1 MB." : `Buffered: ${bytes(Math.round(buffered))}.`}`;
    };

    while (sent < file.size) {
      if (id !== run) return;
      const now = performance.now(), dt = (now - last) / 1000;
      last = now;
      const out = Math.min(buffered, rate * dt);
      buffered -= out;
      sent += out;
      if (paused && buffered < LOW_WATER) paused = false; // the channel's 'bufferedamountlow' event
      // Like pump() in TransDrop: read the next slice only when the channel has room.
      while (!paused && read < total) {
        const start = read * CHUNK;
        let slice;
        try { slice = await file.slice(start, start + CHUNK).arrayBuffer(); }
        catch { // a dropped folder, or a file moved since it was picked
          if (id === run) readout.textContent = `Couldn’t read ${name}. Try a file rather than a folder.`;
          return;
        }
        if (id !== run) return;
        read++;
        buffered += slice.byteLength;
        maxBuffered = Math.max(maxBuffered, buffered);
        if (buffered > HIGH_WATER) paused = true;
        if (performance.now() - now > 12) break; // keep the frame responsive
      }
      paint();
      await new Promise((r) => reduceMotion ? setTimeout(r, 0) : requestAnimationFrame(r));
    }
    sent = file.size;
    paint();
    readout.textContent = `${intro} All delivered. At most ${bytes(Math.round(maxBuffered))} was ever waiting in memory${file.size > HIGH_WATER ? ", however big the file" : ""}.`;
  }
}

// ---------- Graph colouring: FirstFit and CBIP on the same online graph ----------

const GRAPH = {
  order: ["D", "G", "C", "F", "H", "A", "B", "E"],
  edges: [["A", "E"], ["A", "G"], ["A", "H"], ["B", "E"], ["B", "G"], ["C", "H"], ["D", "E"]],
  // A to D along the top, E to H along the bottom: the two sides of the graph.
  at: { A: [40, 40], B: [113, 40], C: [187, 40], D: [260, 40], E: [40, 170], F: [113, 170], G: [187, 170], H: [260, 170] },
};
const COLOURS = ["#2440C2", "#D99A1E", "#2E9668", "#C8473B", "#1B1E26"];
const textOn = ["#fff", "#1B1E26", "#fff", "#fff", "#fff"];

function mountGraph(fig) {
  const box = fig.querySelector(".graphs"), stepBtn = fig.querySelector("[data-step]"), resetBtn = fig.querySelector("[data-reset]");
  const status = el("p", { className: "log" });
  status.setAttribute("role", "status");
  fig.append(status);
  const ff = firstFit(GRAPH.order, GRAPH.edges), cb = cbip(GRAPH.order, GRAPH.edges);
  const panels = [["FirstFit", ff], ["CBIP", cb]].map(([name, colouring]) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 300 210");
    svg.setAttribute("role", "img");
    const caption = el("p");
    box.append(el("div", {}, svg, caption));
    return { name, colouring, svg, caption };
  });
  let shown = 0;

  function draw() {
    const seen = new Set(GRAPH.order.slice(0, shown));
    for (const { name, colouring, svg, caption } of panels) {
      const used = new Set([...seen].map((v) => colouring.get(v)));
      let s = "";
      for (const [u, v] of GRAPH.edges) {
        if (!seen.has(u) || !seen.has(v)) continue;
        const [x1, y1] = GRAPH.at[u], [x2, y2] = GRAPH.at[v];
        s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-opacity=".45" stroke-width="1.5"/>`;
      }
      for (const v of GRAPH.order) {
        if (seen.has(v)) continue;
        const [x, y] = GRAPH.at[v];
        s += `<circle cx="${x}" cy="${y}" r="16" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="3 4"/>`;
      }
      for (const v of seen) {
        const [x, y] = GRAPH.at[v], c = colouring.get(v) - 1, newest = v === GRAPH.order[shown - 1];
        s += `<circle cx="${x}" cy="${y}" r="17" fill="${COLOURS[c]}" ${newest ? 'stroke="currentColor" stroke-width="2.5"' : ""}/>`;
        s += `<text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="600" fill="${textOn[c]}">${c + 1}</text>`;
        s += `<text x="${x}" y="${y < 100 ? y - 24 : y + 34}" text-anchor="middle" font-size="12" fill="currentColor" fill-opacity=".7">${v}</text>`;
      }
      svg.innerHTML = s;
      svg.setAttribute("aria-label", `${name}: ${shown} of 8 vertices revealed, ${used.size} colour${used.size === 1 ? "" : "s"} used`);
      caption.innerHTML = `<b>${name}</b>, ${used.size} colour${used.size === 1 ? "" : "s"}`;
    }
    stepBtn.disabled = shown === GRAPH.order.length;
    const v = GRAPH.order[shown - 1];
    if (!v) { status.textContent = "Nothing revealed yet. Each vertex must be coloured the moment it arrives, knowing only the vertices before it."; return; }
    const nbrs = GRAPH.edges.flatMap(([a, b]) => (a === v ? [b] : b === v ? [a] : [])).filter((u) => GRAPH.order.indexOf(u) < shown - 1);
    status.textContent = `${v} arrives${nbrs.length ? `, touching ${nbrs.join(", ")}` : " with no neighbours yet"}. FirstFit gives it colour ${ff.get(v)}; CBIP gives it ${cb.get(v)}.` +
      (shown === GRAPH.order.length ? ` Done: the graph needed only 2 colours, but neither could know that in time. FirstFit used ${Math.max(...ff.values())} and CBIP ${Math.max(...cb.values())}.` : "");
  }
  stepBtn.addEventListener("click", () => { shown++; draw(); });
  resetBtn.addEventListener("click", () => { shown = 0; draw(); stepBtn.focus(); });
  draw();
}

// ---------- Opal: Reciprocal Rank Fusion ----------

// Illustrative rankings for "quiet hope after a long winter": one from the meaning of each image's words,
// one from how each image looks. The items are photos from Opal's own sample library.
const MEANING = ["Shelley: “If winter comes…”", "Letter, “the snow is melting”", "Poem about first light", "Cherry blossom", "Dandelion in a crack"];
const LOOK = ["Cherry blossom", "Sunrise over fog", "Snowy pines", "Dandelion in a crack", "Shelley: “If winter comes…”"];

function mountRRF(fig) {
  const k = fig.querySelector("[name=k]"), wt = fig.querySelector("[name=wt]"), wi = fig.querySelector("[name=wi]");
  const lists = fig.querySelector(".lists");
  const list = (title, items, cls = "") => `<div class="${cls}"><h4>${title}</h4><ol>${items.map((i) => `<li>${i}</li>`).join("")}</ol></div>`;
  function draw() {
    fig.querySelectorAll("output").forEach((o) => (o.value = fig.querySelector(`[name=${o.htmlFor}]`).value));
    const fused = rrf([[+wt.value, MEANING], [+wi.value, LOOK]], +k.value);
    lists.innerHTML = list("By meaning", MEANING) + list("By look", LOOK) +
      list("Fused", fused.slice(0, 6).map(([id, s]) => `${id} <span>${s.toFixed(4)}</span>`), "fused");
  }
  fig.addEventListener("input", draw);
  draw();
}

// ---------- BeauVocab: the SM-2 variant ----------

function mountSM2(fig) {
  const body = fig.querySelector("tbody"), next = fig.querySelector("[role=status]");
  let state = freshReview("faire"), n = 0;
  fig.querySelectorAll("[data-rate]").forEach((b) => b.addEventListener("click", () => {
    state = processRating(state, b.dataset.rate, 0);
    n++;
    const row = el("tr");
    row.innerHTML = `<td>${n}</td><td>${b.textContent}</td><td>${state.interval} day${state.interval === 1 ? "" : "s"}</td><td>${state.easeFactor.toFixed(2)}</td>`;
    body.append(row);
    next.textContent = `Next review in ${state.interval} day${state.interval === 1 ? "" : "s"}.`;
  }));
  fig.querySelector("[data-reset]").addEventListener("click", () => {
    state = freshReview("faire"); n = 0; body.replaceChildren(); next.textContent = "A new word. Rate your recall.";
  });
}
