// Marquee landing page: the house of seats, the working Home screen, the rating fan, the pair, the year and the lights.
const still = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const make = (tag, cls, html = "") => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
const spell = (m) => [m >= 60 && `${Math.floor(m / 60)} hour${m >= 120 ? "s" : ""}`, m % 60 && `${m % 60} minutes`].filter(Boolean).join(" ");

/** Drag anywhere along a control. A sideways drag moves it; an up-and-down one still scrolls the page. */
function track(el, move) {
  el.addEventListener("pointerdown", (e) => { el.setPointerCapture(e.pointerId); move(e, el.getBoundingClientRect()); });
  el.addEventListener("pointermove", (e) => { if (el.hasPointerCapture(e.pointerId)) move(e, el.getBoundingClientRect()); });
}
/** Arrow keys, Home and End for a slider. */
function keys(el, step, ends) {
  el.addEventListener("keydown", (e) => {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (way) step(way);
    else if (e.key === "Home") ends(0);
    else if (e.key === "End") ends(1);
    else return;
    e.preventDefault();
  });
}

/* ---------- The house: rows of seats curving round the headline ---------- */
function setupHouse(canvas) {
  const copy = document.querySelector(".hero-copy"), pen = canvas.getContext("2d");
  let seats = [], size = 26, level = 0, target = 0, wave = -9e9, frame = 0, last = 0;
  const lay = () => {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), w = box.width, h = box.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = copy.getBoundingClientRect(), narrow = w < 900;
    size = narrow ? 21 : clamp(w / 52, 22, 34);
    const step = size * 1.5, cx = w / 2, cy = c.top - box.top + c.height * 0.44;
    // The first row clears the words, wherever they wrap.
    const rx = c.width / 2 + (narrow ? 56 : size * 1.6), ry = c.height * 0.56 + (narrow ? 52 : size * 1.5);
    seats = [];
    for (let row = 0; row < 60; row += 1) {
      const a = rx + row * step, b = ry + row * step;
      if (a - step > w / 2 && cy + b - step > h) break;
      // Walk outward from the middle so seats sit evenly and light from the centre.
      for (const side of [1, -1]) {
        let t = side === 1 ? 0 : -(size * 1.34) / a;
        while (Math.abs(t) < 2.5) {
          const x = cx + Math.sin(t) * a, y = cy + Math.cos(t) * b;
          if (x > -size && x < w + size && y > -size && y < h + size) seats.push({ x, y, turn: -Math.atan2((x - cx) / a, (y - cy) / b), row, order: row + Math.abs(t) * 0.9 });
          t += (side * size * 1.34) / Math.hypot(a * Math.cos(t), b * Math.sin(t));
        }
      }
    }
    seats.sort((p, q) => p.order - q.order);
    go();
  };
  const draw = (now) => {
    frame = 0;
    const look = getComputedStyle(canvas), off = look.getPropertyValue("--seatOff"), on = look.getPropertyValue("--seat");
    const dt = Math.min(50, now - last || 16); last = now;
    level = still.matches || Math.abs(target - level) < 0.0008 ? target : level + (target - level) * (1 - Math.exp(-dt / 130));
    pen.clearRect(0, 0, canvas.width, canvas.height);
    const edge = level * seats.length, tall = size * 1.14;
    seats.forEach((s, i) => {
      const w = (now - wave - s.row * 65) / 520;
      const light = Math.max(clamp((edge - i) / 14, 0, 1), w > 0 && w < 1 ? Math.sin(w * Math.PI) * 0.9 : 0);
      pen.save();
      pen.translate(s.x, s.y); pen.rotate(s.turn);
      pen.beginPath(); pen.roundRect(-size / 2, -tall / 2, size, tall, size * 0.448);
      pen.fillStyle = off; pen.fill();
      if (light > 0.01) { pen.globalAlpha = light; pen.fillStyle = on; pen.fill(); }
      pen.restore();
    });
    if (level !== target || now - wave < 2200) go();
  };
  const go = () => { if (!frame) frame = requestAnimationFrame(draw); };
  new ResizeObserver(lay).observe(canvas);
  document.fonts.ready.then(lay);
  return { light: (share) => { target = share; go(); }, wave: () => { if (!still.matches) { wave = performance.now(); go(); } }, go };
}

/* ---------- Home: slide to your time and it says what fits, by the app's own rule ---------- */
// A show has its season, the next episode, how many there are and, if we know it, the episode's name.
const queue = () => [
  ["severance", "Severance", 50, [2, 5, 10, "Trojan’s Horse"]], ["slowhorses", "Slow Horses", 47, [3, 4, 6]], ["bear", "The Bear", 34, [3, 6, 10, "Napkins"]],
  ["fleabag", "Fleabag", 27, [2, 1, 6]], ["shogun", "Shōgun", 63, [1, 4, 10]],
  ["ladybird", "Lady Bird", 94], ["pastlives", "Past Lives", 106], ["spirited", "Spirited Away", 125], ["interstellar", "Interstellar", 169],
].map(([art, title, minutes, next]) => ({ art: `img/at-${art}.jpg`, title, minutes, next }));
const detail = ({ next }) => (next ? `S${next[0]} E${next[1]}${next[3] ? `, ${next[3]}` : ""}` : "Film, on your watchlist");
const LEAST = 30, MOST = 180;
function choose(minutes, all) {
  const free = minutes >= MOST, fits = free ? all : all.filter((c) => c.minutes <= minutes);
  const close = free ? all : fits.filter((c) => c.minutes >= minutes - 15), longest = free ? fits : [...fits].sort((a, b) => b.minutes - a.minutes);
  const best = close.find((c) => c.next) || close[0] || longest[0];
  return { best, also: longest.filter((c) => c !== best).slice(0, 3), count: fits.length };
}
function setupHome(screen, house) {
  const live = make("div", "live", `<div class="said"><b></b><span role="status"></span></div>
    <div class="dial" role="slider" tabindex="0" aria-label="Time you have" aria-valuemin="${LEAST}" aria-valuemax="${MOST}"><i></i></div>
    <div class="pick"><div class="art"><img alt=""><span class="tag"></span></div><div class="foot"><div><b class="clip"></b><span class="clip"></span></div>
    <button class="tick" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.4"/></svg></button></div></div><div class="also"></div>`);
  screen.append(live);
  const q = (s) => live.querySelector(s), dial = q(".dial"), tick = q(".tick"), art = q(".art img");
  let minutes = LEAST, all = queue(), best, touched = false, busy = false;
  const show = () => {
    if (!choose(minutes, all).best) all = queue();
    const now = choose(minutes, all), words = minutes >= MOST ? "As long as you like" : spell(minutes);
    q(".said b").textContent = words;
    q(".said span").textContent = `${now.count} title${now.count === 1 ? " fits" : "s fit"}`;
    dial.style.setProperty("--v", (minutes - LEAST) / (MOST - LEAST));
    dial.setAttribute("aria-valuenow", minutes); dial.setAttribute("aria-valuetext", words);
    if (now.best !== best) {
      best = now.best;
      art.src = best.art; art.classList.remove("fresh"); void art.offsetWidth; art.classList.add("fresh");
      q(".tag").textContent = `${best.minutes} min`; q(".foot b").textContent = best.title; q(".foot span").textContent = detail(best);
      tick.setAttribute("aria-label", `Mark ${best.title} watched`);
    }
    const names = now.also.map((c) => c.title).join();
    if (q(".also").dataset.names !== names) {
      q(".also").dataset.names = names;
      q(".also").innerHTML = now.also.map((c) => `<section><div><img src="${c.art}" alt=""></div><b class="clip">${c.title}</b><span>${c.minutes} min</span></section>`).join("");
    }
    house.light(minutes / MOST);
  };
  // A film leaves the list. A show moves on an episode and goes to the back.
  const watched = (c) => {
    all = all.filter((x) => x !== c);
    if (c.next && c.next[1] < c.next[2]) all.push({ ...c, next: [c.next[0], c.next[1] + 1, c.next[2]] });
  };
  const set = (m) => { m = clamp(Math.round(m / 5) * 5, LEAST, MOST); if (m !== minutes) { minutes = m; show(); } };
  track(dial, (e, box) => { touched = true; const knob = box.height / 2; set(LEAST + ((e.clientX - box.left - knob) / (box.width - knob * 2)) * (MOST - LEAST)); });
  keys(dial, (way) => { touched = true; set(minutes + way * 5); }, (end) => { touched = true; set(end ? MOST : LEAST); });
  tick.addEventListener("click", () => {
    if (busy) return;
    busy = touched = true;
    tick.classList.add("done"); house.wave();
    setTimeout(() => { tick.classList.remove("done"); watched(best); best = null; busy = false; show(); }, 650);
  });
  show();
  for (const c of all) new Image().src = c.art;
  // Once, as the doors open, the slider shows what it does.
  if (still.matches) return set(60);
  house.wave();
  let m = LEAST;
  setTimeout(function glide() { if (touched || m >= 60) return; m += 5; set(m); setTimeout(glide, 85); }, 1300);
}

/* ---------- Tour ---------- */
function setupTour() {
  const steps = [...document.querySelectorAll(".step")], shots = [...document.querySelectorAll(".deck img")];
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) [steps, shots].forEach((list) => list.forEach((el, i) => el.classList.toggle("on", i === steps.indexOf(e.target))));
  }, { rootMargin: "-50% 0px -50% 0px" });
  steps.forEach((s) => io.observe(s));
}

/* ---------- Rate it in seats ---------- */
const ANGLES = [-62, -31, 0, 31, 62];
const WORDS = ["Tap a seat", "Walked out", "Not for me", "Not for me", "It was fine", "It was fine", "Liked it", "Liked it", "Loved it", "Loved it", "A favourite"];
function setupFan(fan) {
  const seats = ANGLES.map((a) => {
    const el = make("i", "st"), r = (a * Math.PI) / 180;
    el.style.cssText = `left:${50 + (Math.sin(r) * 126 * 100) / 320}%;top:${((168 - Math.cos(r) * 126) * 100) / 172}%;rotate:${a}deg`;
    fan.append(el);
    return el;
  });
  let value = 0;
  const set = (next) => {
    next = clamp(next, 0, 5);
    if (next === value) return;
    const word = WORDS[next * 2], top = Math.ceil(next) - 1;
    seats.forEach((s, i) => { s.style.setProperty("--f", clamp(next - i, 0, 1)); s.classList.toggle("drop", i === top); });
    value = next;
    fan.querySelector("b").textContent = next || ""; $("word").textContent = word;
    fan.setAttribute("aria-valuenow", next); fan.setAttribute("aria-valuetext", next ? `${next}, ${word}` : "Not rated");
  };
  set(4.5);
  track(fan, (e, box) => {
    const k = box.width / 320, a = (Math.atan2(e.clientX - box.left - 160 * k, 168 * k - (e.clientY - box.top)) * 180) / Math.PI;
    set(a < -85 ? 0 : clamp((Math.floor((a + 77.5) / 15.5) + 1) / 2, 0.5, 5));
  });
  keys(fan, (way) => set(value + way / 2), (end) => set(end ? 5 : 0));
}

/* ---------- Two seats, one show ---------- */
function setupPair(row) {
  const say = $("ahead"), button = $("watch"), cells = Array.from({ length: 10 }, (_, i) => {
    const li = make("li", "", `<span class="pair"><i></i><i></i></span>${i + 1}`);
    row.append(li);
    return li.firstChild;
  });
  let you = 5, sam = 7;
  const show = () => {
    cells.forEach((c, i) => { c.classList.toggle("you", i < you); c.classList.toggle("them", i < sam); });
    say.textContent = you < sam ? `Sam is ${sam - you} ahead` : you === 10 ? "You finished it together" : "You’re in step";
    button.textContent = you === 10 ? "Start again" : `${you < sam ? "I" : "We"} watched episode ${you + 1}`;
    row.setAttribute("aria-label", `Ten episodes. You have watched ${you}, Sam has watched ${sam}.`);
  };
  button.addEventListener("click", () => {
    if (you === 10) [you, sam] = [5, 7];
    else { you += 1; sam = Math.max(sam, you); }
    show();
  });
  show();
}

/* ---------- A seat for every night: a made-up 2026, the same every time ---------- */
const DAY = 864e5, FIRST = Date.UTC(2026, 0, 1), RAMP = ["#9c3049", "#c23a45", "#ff5c43", "#ff9a80", "#ffd9cb"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function sampleYear() {
  let seed = 11;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const nights = Array.from({ length: 365 }, (_, i) => {
    const date = new Date(FIRST + i * DAY), weekday = (date.getUTCDay() + 6) % 7, late = weekday === 4 || weekday === 5;
    return { date, weekday, late, keen: random() + (late ? 0.35 : 0) + 0.2 * Math.cos((i / 365) * 6.3), long: (late ? 60 : 28) + random() ** 1.7 * (late ? 190 : 95), minutes: 0 };
  });
  // The same totals as the app's own pictures: 213 hours over 222 nights.
  const seen = [...nights].sort((a, b) => b.keen - a.keen).slice(0, 222), scale = (213 * 60) / seen.reduce((n, s) => n + s.long, 0);
  seen.forEach((s) => { s.minutes = Math.round(s.long * scale); });
  return nights;
}
function setupYear(plan) {
  const nights = sampleYear(), most = Math.max(...nights.map((n) => n.minutes)), reading = $("reading"), hello = reading.textContent;
  const seats = nights.map((n) => {
    const el = make("i", "");
    el.style.background = n.minutes ? RAMP[Math.min(4, Math.floor((n.minutes * 5) / most))] : "var(--seatOff)";
    plan.append(el);
    return el;
  });
  let order = "calendar", frames = [], at = -1;
  const lit = nights.map((_, i) => i).filter((i) => nights[i].minutes).sort((a, b) => nights[b].minutes - nights[a].minutes);
  const label = (text, x, y) => { const s = make("span", ""); s.textContent = text; s.style.left = `${x}px`; s.style.top = `${y}px`; plan.append(s); };
  const lay = (moving) => {
    const w = plan.clientWidth, h = plan.clientHeight;
    plan.querySelectorAll("span").forEach((s) => s.remove());
    frames = nights.map((_, i) => frames[i] && { ...frames[i], show: false } || { x: w / 2, y: h / 2, w: 2, h: 2, show: false });
    if (order === "calendar") {
      const row = (h - 30) / 12, dip = w > 700 ? 34 : 14;
      nights.forEach(({ date }, i) => {
        const m = date.getUTCMonth(), d = date.getUTCDate(), scale = 0.84 + (0.16 * m) / 11, u = (d - 16) / 15, half = w / 2 - 26, step = (half / 15) * scale;
        frames[i] = { x: w / 2 + 8 + u * half * scale, y: 30 + row * (m + 0.5) - dip * u * u, w: Math.min(step - 2, 30), h: Math.min(row - 5, step * 1.05, 30) * scale, show: true };
        if (d === 1) label("JFMAMJJASOND"[m], w / 2 + 8 - half * scale - step / 2 - 10, 30 + row * (m + 0.5) - dip);
      });
    } else if (order === "weekdays") {
      const column = (w - 12) / 7, floor = h - 30, piles = DAYS.map(() => []);
      lit.forEach((i) => piles[nights[i].weekday].push(i));
      const deepest = Math.max(...piles.map((p) => p.length));
      let abreast = 1, wide = 0;
      for (let n = 1; n <= 8; n += 1) {
        const fits = Math.min((column - 10) / n - 2, (floor / Math.ceil(deepest / n) - 3) / 1.14, 34);
        if (fits > wide) [abreast, wide] = [n, fits];
      }
      piles.forEach((pile, c) => {
        const middle = 6 + column * (c + 0.5);
        pile.forEach((i, k) => { frames[i] = { x: middle + ((k % abreast) - (abreast - 1) / 2) * (wide + 2), y: floor - (Math.floor(k / abreast) + 0.5) * (wide * 1.14 + 3), w: wide, h: wide * 1.14, show: true }; });
        label(DAYS[c], middle, h - 8);
      });
    } else {
      const step = w / lit.length;
      lit.forEach((i, k) => { const tall = Math.max(6, ((h - 20) * nights[i].minutes) / most); frames[i] = { x: step * (k + 0.5), y: h - tall / 2, w: Math.max(step * 0.62, step - 2.5), h: tall, show: true }; });
    }
    seats.forEach((el, i) => {
      const f = frames[i];
      el.style.transitionDelay = moving ? `${(i % 31) * 7}ms` : "0s";
      Object.assign(el.style, { width: `${f.w}px`, height: `${f.h}px`, transform: `translate(${f.x - f.w / 2}px, ${f.y - f.h / 2}px)`, opacity: f.show ? 1 : 0, borderRadius: order === "longest" ? "99px" : "" });
    });
  };
  const touch = (i) => {
    if (i === at) return;
    seats[at]?.classList.remove("at"); at = i; seats[at]?.classList.add("at");
    const n = nights[i];
    reading.textContent = n ? `${n.date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}. ${n.minutes ? `${spell(n.minutes)[0].toUpperCase()}${spell(n.minutes).slice(1)}.` : "A night off."}` : hello;
  };
  const find = (e) => {
    const box = plan.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    let best = -1, near = 22;
    frames.forEach((f, i) => { if (!f.show) return; const away = Math.hypot(Math.max(0, Math.abs(f.x - x) - f.w / 2), Math.max(0, Math.abs(f.y - y) - f.h / 2)); if (away < near) [near, best] = [away, i]; });
    touch(best);
  };
  plan.addEventListener("pointermove", find);
  plan.addEventListener("pointerdown", find);
  plan.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") touch(-1); });
  const tabs = [...document.querySelectorAll("[data-order]")];
  tabs.forEach((t) => t.addEventListener("click", () => {
    order = t.dataset.order; touch(-1);
    tabs.forEach((b) => b.setAttribute("aria-pressed", b === t));
    lay(!still.matches);
  }));
  let width = 0;
  new ResizeObserver(() => { if (plan.clientWidth !== width) { width = plan.clientWidth; lay(false); } }).observe(plan);
}

/* ---------- Lights down: the whole page, for this visit ---------- */
function setupLights(lamp, house) {
  const system = matchMedia("(prefers-color-scheme: dark)"), bar = document.querySelector('meta[name="theme-color"]');
  const set = (dark) => {
    root.classList.toggle("dark", dark);
    lamp.setAttribute("aria-checked", dark);
    bar.content = dark ? "#4A0C22" : "#FFB8A0";
    house.go();
  };
  set(system.matches);
  system.addEventListener("change", (e) => set(e.matches));
  lamp.addEventListener("click", () => set(!root.classList.contains("dark")));
}

/* ---------- The logo takes its seats when you reach it ---------- */
function setupMark(mark) {
  const seat = (a, big) => (big ? `<rect x="-15.5" y="-92" width="31" height="36" rx="14.3" fill="var(--fill)" transform="translate(60 99) rotate(${a})"/>` : `<rect x="-12.5" y="-49.5" width="25" height="29" rx="11.5" fill="var(--seat)" transform="translate(60 99) rotate(${a})"/>`);
  mark.innerHTML = `<rect x="41" y="93" width="38" height="11" rx="5.5" fill="var(--fill)"/>${[-54, 0, 54].map((a) => seat(a)).join("")}${ANGLES.map((a) => seat(a, true)).join("")}`;
  if (still.matches) return;
  const rects = [...mark.children].slice(1);
  rects.forEach((r) => { r.style.opacity = 0; });
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    rects.forEach((r, i) => {
      const home = r.getAttribute("transform");
      r.style.opacity = "";
      r.animate([{ opacity: 0, transform: `${home.replace(/translate\((\S+) (\S+)\)/, "translate($1px, $2px)").replace(/rotate\((\S+)\)/, "rotate($1deg)")} translateY(14px) scale(.7)` }, { opacity: 1 }], { duration: 520, delay: i * 70, easing: "cubic-bezier(.3, 1.6, .5, 1)", fill: "backwards" });
    });
  }, { threshold: 0.6 });
  io.observe(mark);
}

const house = setupHouse($("house"));
setupLights($("lamp"), house);
setupHome($("home"), house);
setupTour();
setupFan($("fan"));
setupPair($("row"));
setupYear($("plan"));
setupMark($("mark"));
