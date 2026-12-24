import { $ } from "../kit.js";
const root = $("#gap"), tracks = $("[data-tracks]", root), NAME = { 0: "Again", 2: "Hard", 3: "Good", 4: "Easy" }, CLASSIC = { 0: 1, 2: 3, 3: 4, 4: 5 };
let log = [];
// lib/srs.ts from BeauVocab: again, hard, good, easy are 0, 2, 3, 4.
function beau(ratings) {
  let ease = 2.5, n = 0, gap = 0;
  return ratings.map((r) => {
    if (r === 0) { n = 0; gap = 1; } else { n++; gap = n === 1 ? 1 : n === 2 ? 3 : Math.round(gap * ease); }
    ease = Math.max(1.3, ease + (0.1 - (3 - r) * (0.08 + (3 - r) * 0.02)));
    if (r === 2 && gap > 1) gap = Math.max(1, Math.round(gap * 0.8));
    if (r === 4) gap = Math.round(gap * 1.3);
    ease = Math.round(ease * 100) / 100;
    return gap;
  });
}
function sm2(ratings) {
  let ease = 2.5, n = 0, gap = 0;
  return ratings.map((r) => {
    const q = CLASSIC[r];
    if (q < 3) { n = 0; gap = 1; } else { n++; gap = n === 1 ? 1 : n === 2 ? 6 : Math.round(gap * ease); }
    ease = Math.max(1.3, ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    return gap;
  });
}
const days = (d) => (d < 60 ? `${d} ${d === 1 ? "day" : "days"}` : d < 700 ? `${Math.round(d / 30.44)} months` : `${(d / 365.25).toFixed(1)} years`);
function show() {
  const a = beau(log), b = sm2(log), sum = (x) => x.reduce((s, v) => s + v, 0), span = Math.max(sum(a), sum(b), 1);
  $("[data-next]", root).textContent = days(a.at(-1));
  $("[data-said]", root).textContent = `You said ${log.map((r) => NAME[r]).join(", ")}. SM-2 would wait ${days(b.at(-1))}.`;
  tracks.innerHTML = [["BeauVocab", a], ["SM-2", b]].map(([n, gaps]) => `<p style="font-weight:600;margin:.6rem 0 .3rem">${n}, ${days(sum(gaps))} in all</p><div style="background:var(--paper);height:4.4rem;display:flex">${gaps.map((g, i) => { const w = (g / span) * 100; return `<div style="flex:0 0 ${w}%;background:var(--${["marigold", "pink", "blue"][i % 3]});overflow:hidden;white-space:nowrap;padding:${(w * tracks.clientWidth) / 100 > 74 ? ".5rem .6rem" : 0};box-sizing:border-box">${(w * tracks.clientWidth) / 100 > 74 ? days(g) : ""}</div>`; }).join("")}</div>`).join("");
}
root.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if ("clear" in b.dataset) log = [3]; else if (log.length < 12) log.push(+b.dataset.r);
  show();
  if (log.length === 12) $("[data-said]", root).textContent += " Twelve reviews is enough. Start a new word.";
});
log = [3, 3, 3, 3]; show();
