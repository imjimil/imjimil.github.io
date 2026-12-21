// FluxMetric landing page: a live Flux, the Ask Flux demo, the feature tour and the light/dark compare.
const still = matchMedia("(prefers-reduced-motion: reduce)");

// Nav gets a hairline once the page moves.
const nav = document.querySelector(".nav-wrap");
const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* ---------- Flux, drawn from the app's geometry (src/components/flux/geometry.ts) ---------- */
const BODY = "M22 72 C 18 50, 42 36, 64 37 C 92 38, 104 56, 101 78 C 98 98, 76 105, 56 104 C 34 103, 25 92, 22 72 Z";
const SHADE = "M24 84 C 32 100, 84 108, 99 86 C 94 100, 76 105, 56 104 C 38 103, 28 96, 24 84 Z";
const E = [{ x: 56, y: 64 }, { x: 80, y: 62 }], M = { x: 69, y: 78 }, INK = "#10241D";
const oval = (cx, cy, rx, ry) => `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
const line = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;
const arcs = (dir) => line(E.map((e) => `M${e.x - 4} ${e.y + 1} Q${e.x} ${e.y - 4 * dir} ${e.x + 4} ${e.y + 1}`).join(" "));
const open = (s = 1) => `<g class="fx-eyes">${E.map((e) => `<ellipse cx="${e.x}" cy="${e.y}" rx="${3.8 * s}" ry="${5.2 * s}" fill="${INK}"/><circle cx="${e.x + 1.4 * s}" cy="${e.y - 2 * s}" r="${1.3 * s}" fill="#fff"/>`).join("")}</g>`;
const blush = E.map((e, i) => `<ellipse cx="${e.x + (i ? 8 : -8)}" cy="${e.y + 9}" rx="5" ry="3" fill="#FF6F98" opacity=".6"/>`).join("");
const smile = `<path d="M${M.x - 6} ${M.y - 2} Q${M.x} ${M.y + 7} ${M.x + 6} ${M.y - 2} Z" fill="${INK}"/>`;
// The worst Flux ever feels is concerned: never alarmed, angry or crying.
const FACES = {
  calm: () => open() + line(`M${M.x - 5} ${M.y - 1} Q${M.x} ${M.y + 3.5} ${M.x + 5} ${M.y - 1}`),
  pleased: () => arcs(1) + smile + blush,
  curious: () => open(1.12) + `<path d="${oval(M.x + 1, M.y + 1, 3, 3.6)}" fill="${INK}"/>`,
  thinking: () => open() + line(`M${M.x - 4} ${M.y} L${M.x + 4} ${M.y - 0.5}`),
  concerned: () => open(0.95) + line(`M${E[0].x - 5} ${E[0].y - 9} L${E[0].x + 4} ${E[0].y - 11} M${E[1].x + 5} ${E[1].y - 9} L${E[1].x - 4} ${E[1].y - 11}`) + line(`M${M.x - 5} ${M.y + 1.5} Q${M.x} ${M.y - 2} ${M.x + 5} ${M.y + 1.5}`),
  dizzy: () => line(E.map((e) => `M${e.x - 3} ${e.y - 3} L${e.x + 3} ${e.y + 3} M${e.x + 3} ${e.y - 3} L${e.x - 3} ${e.y + 3}`).join(" ")) + `<path d="${oval(M.x, M.y + 1, 2.6, 2.2)}" fill="${INK}"/>`,
};

function makeFlux(el) {
  el.innerHTML = `<svg viewBox="14 30 96 82" aria-hidden="true"><g class="fx-all"><g class="fx-body">
    <ellipse cx="45" cy="104" rx="8" ry="4" fill="#F27FA3"/><ellipse cx="74" cy="104" rx="8" ry="4" fill="#F27FA3"/>
    <path d="${BODY}" fill="#FF9DBB"/><path d="${SHADE}" fill="#F27FA3"/>
    <g class="fx-face"></g></g></g></svg>`;
  const face = el.querySelector(".fx-face");
  let mood = el.dataset.mood || "calm";
  const draw = () => (face.innerHTML = FACES[mood]());
  draw();
  const blink = () => {
    const eyes = face.querySelector(".fx-eyes");
    if (!eyes) return Promise.resolve();
    eyes.classList.add("shut");
    return new Promise((r) => setTimeout(() => { eyes.classList.remove("shut"); r(); }, 120));
  };
  const replay = (cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  // Blink every 4 to 7 s; glance every 2.5 to 6.5 s. Both rest while the page is hidden.
  const loop = (fn, lo, hi) => { const tick = () => { if (!document.hidden) fn(); setTimeout(tick, lo + Math.random() * (hi - lo)); }; setTimeout(tick, lo); };
  loop(blink, 4000, 7000);
  if (!still.matches) loop(() => {
    const x = (Math.random() - 0.5) * 7, y = (Math.random() - 0.5) * 3;
    face.style.transform = `translate(${x}px, ${y}px)`;
    setTimeout(() => (face.style.transform = ""), 1400);
  }, 2500, 6500);

  return {
    // Faces change behind a blink, as in the app.
    set(next) { if (next === mood) return; const eyes = face.querySelector(".fx-eyes"); if (eyes) eyes.classList.add("shut"); setTimeout(() => { mood = next; draw(); }, 90); },
    hop: () => replay("hop"),
    squish: () => replay("squish"),
    get mood() { return mood; },
  };
}

// The hero Flux: a tap squishes him, three quick taps make him dizzy, and he hops hello on arrival.
const perch = document.querySelector(".flux-live.perch");
if (perch) {
  const f = makeFlux(perch);
  let taps = [];
  perch.addEventListener("click", () => {
    const now = Date.now();
    taps = taps.filter((t) => now - t < 900).concat(now);
    if (taps.length >= 3) {
      taps = [];
      f.set("dizzy"); f.hop();
      setTimeout(() => f.set("pleased"), 1600);
    } else f.squish();
  });
  if (!still.matches) setTimeout(f.hop, 1900);
}

/* ---------- Ask Flux: real answers from the sample data in the screenshots ---------- */
const ANSWERS = [
  { q: "How much did I spend on dining this month?", a: "You’ve spent $140.52 on dining this month, $13.81 more than by this point last month.", mood: "curious" },
  { q: "How much can I spend today?", a: "About $29 a day for the 12 days left, after $45 in bills. You’re doing fine.", mood: "pleased" },
  { q: "Where can I cut back?", a: "Rent is most of it, and that one’s fixed. Shopping and dining are the ones you can move. Want me to set a limit?", mood: "thinking" },
  { q: "Can you set a dining budget for me?", a: "Here’s a dining budget of $130 a month, a little under this month’s pace. Confirm below if you’d like it.", mood: "pleased", confirm: true },
];
const chatFlux = document.querySelector(".reply .flux-live");
if (chatFlux) {
  const f = makeFlux(chatFlux);
  const asked = document.getElementById("asked"), answer = document.getElementById("answer"), confirm = document.getElementById("confirm");
  const chips = [...document.querySelectorAll(".question")];
  const fresh = (el) => { el.classList.remove("fresh"); void el.offsetWidth; el.classList.add("fresh"); };
  const ask = (i) => {
    const it = ANSWERS[i];
    chips.forEach((c, j) => { c.classList.toggle("on", i === j); c.setAttribute("aria-pressed", i === j); });
    asked.textContent = it.q; fresh(asked);
    confirm.hidden = true;
    f.set("thinking");
    answer.textContent = "…";
    setTimeout(() => {
      answer.textContent = it.a; fresh(answer.parentElement);
      f.set(it.mood);
      if (it.mood === "pleased") f.hop();
      if (it.confirm) { confirm.hidden = false; fresh(confirm); }
    }, still.matches ? 0 : 650);
  };
  chips.forEach((c, i) => c.addEventListener("click", () => ask(i)));
  confirm.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    confirm.hidden = true;
    answer.textContent = act === "yes" ? "Done. Dining is now $130 a month, and you can undo it any time." : "No problem. Nothing changed.";
    fresh(answer.parentElement);
    f.set(act === "yes" ? "pleased" : "calm");
    if (act === "yes") f.hop();
  });
}

/* ---------- Tour: the step nearest the middle of the screen picks the screenshot ---------- */
const steps = [...document.querySelectorAll(".step")];
const shots = [...document.querySelectorAll(".deck img")];
const show = (i) => {
  steps.forEach((s, j) => s.classList.toggle("on", j === i));
  shots.forEach((s, j) => s.classList.toggle("on", j === i));
};
const tourIo = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) show(steps.indexOf(e.target));
}, { rootMargin: "-45% 0px -45% 0px" });
steps.forEach((s) => tourIo.observe(s));

/* ---------- Light/dark compare: the range input is the control; the picture follows it ---------- */
for (const frame of document.querySelectorAll(".compare-frame")) {
  const input = frame.querySelector("input");
  const set = () => frame.style.setProperty("--split", input.value + "%");
  input.addEventListener("input", set);
  set();
}
