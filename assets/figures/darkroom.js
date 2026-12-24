import { $, loop } from "../kit.js";
const LOOK = .6, IMAGE = .15, POSTS = Array.from({ length: 20 }, (_, i) => ({ video: i % 4 === 2, images: 2 + ((i * 5) % 9) }));
const root = $("#plug"), go = $("[data-go]", root), said = $("[data-said]", root);
const COLOUR = { todo: "paper", looking: "marigold", found: "marigold", saving: "marigold", done: "green", video: "ink", failed: "blue" };
const WORD = { todo: "", looking: "look", found: "held", saving: "saving", done: "saved", video: "video", failed: "failed" };

// The earlier version: ten at a time, look all of them up, then download. The cursor moves during the lookups.
const cursor = { name: "It remembers a position", state: [], at: 0, jobs: [], batch: [], phase: "look" };
cursor.reset = () => { cursor.state = POSTS.map(() => "todo"); cursor.at = 0; cursor.jobs = []; cursor.batch = []; cursor.phase = "look"; cursor.end = 0; };
cursor.step = (dt) => {
  if (cursor.phase === "look") {
    if (!cursor.end) cursor.end = Math.min(20, cursor.at + 10);
    while (cursor.jobs.length < 3 && cursor.at < cursor.end) { cursor.state[cursor.at] = "looking"; cursor.jobs.push({ i: cursor.at++, left: LOOK }); }
    for (const j of cursor.jobs) if ((j.left -= dt) <= 0) { cursor.state[j.i] = POSTS[j.i].video ? "video" : "found"; if (!POSTS[j.i].video) cursor.batch.push(j.i); }
    cursor.jobs = cursor.jobs.filter((j) => j.left > 0);
    if (!cursor.jobs.length && cursor.at >= cursor.end) cursor.phase = "save";
  } else {
    if (!cursor.jobs.length && cursor.batch.length) { const i = cursor.batch.shift(); cursor.state[i] = "saving"; cursor.jobs.push({ i, left: POSTS[i].images * IMAGE }); }
    const j = cursor.jobs[0];
    if (j && (j.left -= dt) <= 0) { cursor.state[j.i] = "done"; cursor.jobs = []; }
    if (!cursor.jobs.length && !cursor.batch.length) { cursor.phase = "look"; cursor.end = 0; }
  }
};
cursor.close = () => { cursor.state = cursor.state.map((s) => (s === "looking" ? "failed" : s === "found" || s === "saving" ? "todo" : s)); cursor.jobs = []; cursor.batch = []; cursor.phase = "look"; cursor.end = 0; };
cursor.over = () => cursor.at >= 20 && !cursor.jobs.length && !cursor.batch.length;

// The present version: three workers claim, look up and download. Only outcomes are written down.
const ledger = { name: "It remembers what is finished", state: [], jobs: [] };
ledger.reset = () => { ledger.state = POSTS.map(() => "todo"); ledger.jobs = []; };
ledger.step = (dt) => {
  while (ledger.jobs.length < 3) { const i = ledger.state.indexOf("todo"); if (i < 0) break; ledger.state[i] = "looking"; ledger.jobs.push({ i, left: LOOK }); }
  for (const j of ledger.jobs) if ((j.left -= dt) <= 0) {
    if (ledger.state[j.i] === "looking" && !POSTS[j.i].video) { ledger.state[j.i] = "saving"; j.left = POSTS[j.i].images * IMAGE; } else { ledger.state[j.i] = POSTS[j.i].video ? "video" : "done"; j.gone = true; }
  }
  ledger.jobs = ledger.jobs.filter((j) => !j.gone);
};
ledger.close = () => { for (const j of ledger.jobs) ledger.state[j.i] = "todo"; ledger.jobs = []; };
ledger.over = () => ledger.state.every((s) => s === "done" || s === "video");

const lanes = [cursor, ledger];
$("[data-lanes]", root).innerHTML = lanes.map((l) => `<div><p style="font-weight:700;font-size:1.3rem;margin-bottom:.6rem">${l.name}</p><ol style="list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(5,1fr)">${POSTS.map((_, i) => `<li style="margin:0;padding:.45rem .5rem;height:3.7rem;line-height:1.1"><b>${i + 1}</b><br><span></span></li>`).join("")}</ol><p style="margin-top:.6rem"></p></div>`).join("");
const tiles = [...root.querySelectorAll("ol")].map((o) => [...o.children]), notes = [...root.querySelectorAll("ol + p")];
let open = false, closed = 0;
function draw() {
  lanes.forEach((l, k) => {
    const lost = l === cursor ? l.state.filter((s, i) => s === "todo" && i < l.at).length : 0;
    l.state.forEach((s, i) => {
      const skip = l === cursor && s === "todo" && i < l.at, li = tiles[k][i], c = skip ? "blue" : COLOUR[s], word = skip ? "passed" : WORD[s];
      li.style.background = `var(--${c})`; li.style.color = c === "ink" ? "var(--paper)" : ""; if (li.lastChild.textContent !== word) li.lastChild.textContent = word;
    });
    const n = (s) => l.state.filter((x) => x === s).length, failed = n("failed");
    notes[k].textContent = `${n("done")} of 15 saved.` + (l === cursor ? ` Position ${l.at}.` : "") + (lost ? ` ${lost} passed without a word.` : "") + (failed ? ` ${failed} marked as failed.` : "");
  });
}
const clock = loop(root, (dt) => {
  if (!open) return false;
  for (const l of lanes) if (!l.over()) l.step(dt);
  draw();
  if (lanes.every((l) => l.over())) {
    open = false; go.textContent = "Start"; go.disabled = true;
    const miss = cursor.state.filter((s) => s === "todo" || s === "failed").length;
    said.textContent = `Both say they are finished. ${miss ? `The one with a position is missing ${miss} ${miss === 1 ? "post" : "posts"}. The other has them all.` : closed ? "This time the position was lucky. Try closing it during the lookups." : "Nobody closed the tab, so both are right. Start over and interrupt them."}`;
    return false;
  }
});
go.addEventListener("click", () => {
  open = !open;
  if (open) { go.textContent = "Close the tab"; said.textContent = closed ? "Open again. Each side carries on from what it wrote down." : "Working."; clock.start(); }
  else { closed++; for (const l of lanes) l.close(); go.textContent = "Open it again"; said.textContent = "The tab is closed. This is everything that was written down."; draw(); }
});
const reset = () => { open = false; closed = 0; go.disabled = false; go.textContent = "Start"; lanes.forEach((l) => l.reset()); said.textContent = "Twenty posts, five of them videos."; draw(); };
$("[data-reset]", root).addEventListener("click", reset);
reset();
