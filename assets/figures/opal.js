import { $, still } from "../kit.js";

// --- Made-up rankings for "quiet hope after a long winter". Only the arithmetic is Opal's. ---
const PHOTOS = {
  shelley: ["“If Winter comes, can Spring be far behind?”", 2], crocus: ["Crocuses in snow", 2],
  dickinson: ["“Hope is the thing with feathers”", 2], sunrise: ["Sunrise above the clouds", 2],
  avenue: ["Avenue of frosted trees", 1], blossom: ["Blossom on a branch", 1],
  frost: ["“The woods are lovely, dark and deep”", 1], pines: ["Pines under snow", 1],
  discontent: ["“Now is the winter of our discontent”", 0], coats: ["Winter coat sale", 0], hours: ["“Quiet hours” sign", 0],
  dock: ["Dock at sea", 0], dandelion: ["Dandelion clock", 0], receipt: ["Receipt from the After Hours café", 0],
};
const JUDGES = [
  { name: "Keywords", colour: "pink", list: ["discontent", "coats", "hours", "shelley", "dickinson", "receipt"] },
  { name: "Meaning", colour: "marigold", list: ["shelley", "dickinson", "discontent", "frost", "hours", "coats", "receipt"] },
  { name: "Look", colour: "blue", list: ["sunrise", "avenue", "crocus", "shelley", "pines", "dock", "blossom", "dandelion"] },
];
const K = [1, 5, 10, 20, 40, 60, 100], SHIPPED = [0, 1, 1, 5];

// Ported from fusion.rs. Ties keep first-seen order; scores are rounded so that equal sums tie.
function rrf(weights, k) {
  const scores = new Map();
  JUDGES.forEach(({ list }, j) => list.forEach((id, rank) => scores.set(id, (scores.get(id) || 0) + weights[j] / (k + rank + 1))));
  return [...scores].map(([id, s]) => [id, +s.toFixed(9)]).sort((a, b) => b[1] - a[1]);
}
// Ported from eval.rs.
const dcg = (grades) => grades.slice(0, 10).reduce((sum, g, i) => sum + (2 ** g - 1) / Math.log2(i + 2), 0);
const IDEAL = dcg(Object.values(PHOTOS).map((p) => p[1]).sort((a, b) => b - a));
const ndcg = (ranked) => dcg(ranked.map(([id]) => PHOTOS[id][1])) / IDEAL;

const root = $("#bench"), votes = $("[data-votes]", root), box = $("[data-list]", root);
votes.innerHTML = [...JUDGES, { name: "k", colour: "paper" }].map(({ name, colour }, i) => `
  <label style="background:var(--${colour});padding:.8rem 1rem .3rem;font-weight:650"><span style="display:flex;justify-content:space-between">${name}<output></output></span>
  <input type="range" min="0" max="${i < 3 ? 2 : K.length - 1}" step="${i < 3 ? 0.25 : 1}" value="${SHIPPED[i]}"></label>`).join("");
const slides = [...votes.querySelectorAll("input")], outs = [...votes.querySelectorAll("output")];

box.innerHTML = `<ol style="list-style:none;padding:0"></ol><p style="font-weight:650;margin:1rem 0 .6rem">Below tenth place, nothing counts</p><ol start="11" style="list-style:none;padding:0"></ol>`;
const [top, rest] = box.querySelectorAll("ol");
const rows = Object.fromEntries(Object.entries(PHOTOS).map(([id, [name, grade]]) => {
  const li = document.createElement("li");
  li.style.cssText = "display:grid;grid-template-columns:1.9rem minmax(0,1fr) 2.1rem;align-items:center;margin-bottom:.45rem";
  li.innerHTML = `<b data-place style="align-self:end;line-height:2.25rem;height:2.1rem"></b><div style="display:flex;flex-wrap:wrap;align-items:center"><span style="flex:1 1 17rem;max-width:22rem;padding-right:.8rem">${name}</span><span data-bar style="flex:2 1 17rem;display:flex;height:2.1rem;line-height:2.25rem"></span></div>
    <span style="align-self:end;text-align:center;height:2.1rem;line-height:2.25rem;font-weight:700;${grade ? "background:var(--ink);color:var(--paper)" : ""}"><span class="skip">grade </span>${grade}</span>`;
  return [id, li];
}));

const say = (n) => n.toFixed(3);
function draw(move) {
  const v = slides.map((s) => +s.value), weights = v.slice(0, 3), k = K[v[3]];
  const ranked = rrf(weights, k), score = ndcg(ranked), diff = score - ndcg(rrf(SHIPPED.slice(0, 3), 60));
  const before = move && !still.matches && Object.values(rows).map((li) => [li, li.getBoundingClientRect().top]);
  outs.forEach((o, i) => { o.textContent = i < 3 ? v[i] : k; });
  slides[3].setAttribute("aria-valuetext", k);

  const lead = ranked[0][1] || 1;
  ranked.forEach(([id], i) => {
    const li = rows[id];
    li.getAnimations().forEach((a) => a.cancel());
    $("[data-place]", li).textContent = i + 1;
    (i < 10 ? top : rest).append(li);
  });
  const wide = $("[data-bar]", rows.shelley).clientWidth;
  for (const [id] of ranked) $("[data-bar]", rows[id]).innerHTML = JUDGES.map(({ name, colour, list }, j) => {
    const at = list.indexOf(id) + 1, part = at && weights[j] / (k + at) / lead, px = part * wide;
    return part ? `<span style="width:${part * 100}%;background:var(--${colour});overflow:hidden;white-space:nowrap;text-align:center">${px > 96 ? `${name} ${at}` : px > 22 ? at : ""}</span>` : "";
  }).join("") || "no votes";
  if (before) for (const [li, y] of before) {
    const dy = y - li.getBoundingClientRect().top;
    if (dy) li.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
  }

  $("[data-score]", root).textContent = say(score);
  const wrong = ranked.findIndex(([id]) => !PHOTOS[id][1]), right = ranked.slice(0, 10).filter(([id]) => PHOTOS[id][1]).length;
  const shipped = v.every((x, i) => x === SHIPPED[i]);
  $("[data-said]", root).textContent = (weights.some(Boolean) ? "" : "Nobody is voting, so the order is only the order of arrival. ")
    + (shipped ? "These are the settings Opal ships with. " : Math.abs(diff) < 0.0005 ? "The same score as the shipped settings. " : `${say(Math.abs(diff))} ${diff < 0 ? "below" : "above"} the shipped settings. `)
    + `The first ten hold ${right} of the 8 right answers. The first wrong one is in place ${wrong + 1}: ${PHOTOS[ranked[wrong][0]][0]}.`;
}
slides.forEach((s) => s.addEventListener("input", () => draw(true)));
root.querySelectorAll("[data-set]").forEach((b) => b.addEventListener("click", () => {
  b.dataset.set.split(",").forEach((x, i) => { slides[i].value = x; });
  draw(true);
}));
let w = 0;
new ResizeObserver(() => { if (box.clientWidth !== w) { w = box.clientWidth; draw(); } }).observe(box);
draw();
