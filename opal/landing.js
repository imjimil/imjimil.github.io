// Opal landing page: the app itself in three windows, the Mac/Windows compare and the phone film.
const still = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
const isMac = navigator.userAgent.includes("Mac"); // as the app decides its look
root.classList.toggle("not-mac", !isMac);

// Nav gets a hairline once the page moves.
const nav = document.querySelector(".nav-wrap");
const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

/** The app in one window: loaded near the screen, asked for things by message, handed over on a click. */
function liveWindow(el, { onReady, onTaken, onSight } = {}) {
  const width = +el.dataset.width, height = width * 10 / 16;
  const frame = document.createElement("iframe");
  const shield = document.createElement("div");
  shield.className = "shield";
  frame.title = "Opal with sample photos";
  Object.assign(frame.style, { width: width + "px", height: height + "px" });
  new ResizeObserver(() => (frame.style.transform = `scale(${el.clientWidth / width})`)).observe(el);

  let ready = false, wish = null;
  const send = (w) => { if (ready) frame.contentWindow.postMessage(w, location.origin); else wish = w; };
  const taken = () => { el.classList.add("mine"); onTaken?.(); };
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow) return;
    if (e.data === "mine") taken();
    if (e.data !== "ready") return;
    ready = true;
    el.classList.add("ready");
    if (wish) send(wish);
    onReady?.();
  });

  // The first click goes through to what is under it.
  shield.addEventListener("click", (e) => {
    if (!ready) return;
    const s = el.clientWidth / width; // offsetX is in the window's own plane, so the hero's tilt doesn't matter
    const at = frame.contentDocument.elementFromPoint(e.offsetX / s, e.offsetY / s);
    send({ stop: true });
    taken();
    frame.contentWindow.focus();
    const field = at?.closest(".search")?.querySelector("input");
    if (field) field.focus();
    else at?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: frame.contentWindow }));
  });
  el.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && el.classList.remove("mine"));
  addEventListener("pointerdown", (e) => !el.contains(e.target) && el.classList.remove("mine"));

  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    frame.src = "demo/";
    el.append(frame, shield);
  }, { rootMargin: "600px 0px" }).observe(el);
  if (onSight) new IntersectionObserver(([e]) => onSight(e.isIntersecting), { threshold: 0.35 }).observe(el);
  return send;
}

if (matchMedia("(min-width: 761px)").matches) {
  root.classList.add("has-live");
  if (!isMac) for (const img of document.querySelectorAll(".live > img")) img.src = img.getAttribute("src").replace(".jpg", "-win.jpg");

  // Hero: it searches by itself, one feeling after another, until someone clicks.
  {
    const chips = [...document.querySelectorAll(".query")];
    const LOOK = 4200; // time to look at each answer
    let now = -1, spent = 0, last = 0, playing = false, auto = !still.matches, seen = false, ready = false;
    const send = liveWindow(document.getElementById("hero"), {
      onReady() { ready = true; if (auto) play(); },
      onTaken() { auto = false; mark(-1); },
      onSight(yes) { seen = yes; if (yes && ready && auto) play(); },
    });
    const mark = (i) => chips.forEach((c, j) => { c.setAttribute("aria-pressed", i === j); c.classList.toggle("on", i === j); c.style.setProperty("--p", 0); });
    const go = (i) => { now = i; spent = 0; mark(i); send({ search: chips[i].dataset.search }); };
    function play() {
      if (playing) return;
      playing = true;
      last = performance.now();
      if (now < 0) go(0);
      requestAnimationFrame(function tick(t) {
        if (!auto || !seen) return void (playing = false);
        spent += t - last;
        last = t;
        const whole = chips[now].dataset.search.length * 38 + LOOK;
        chips[now].style.setProperty("--p", Math.min(1, spent / whole));
        if (spent >= whole) go((now + 1) % chips.length);
        requestAnimationFrame(tick);
      });
    }
    chips.forEach((c, i) => c.addEventListener("click", () => { auto = false; go(i); }));
    mark(-1);
  }

  // Search tour: the step nearest the middle of the screen is what the app does.
  if (matchMedia("(min-width: 961px)").matches) {
    const steps = [...document.querySelectorAll(".step")];
    const send = liveWindow(document.getElementById("tour"));
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting && !e.target.classList.contains("now")) {
        steps.forEach((s) => { s.classList.toggle("on", s === e.target); s.classList.toggle("now", s === e.target); });
        const { search, open } = e.target.dataset;
        send(open === undefined ? { search } : { search, open: +open });
      }
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach((s) => io.observe(s));
  }

  // Library: the tabs move the app between its views.
  {
    const tabs = [...document.querySelectorAll(".tabs button")];
    const mark = (tab) => tabs.forEach((t) => t.setAttribute("aria-pressed", t === tab));
    const night = document.getElementById("night");
    const send = liveWindow(document.getElementById("shelf"), { onReady: () => night.checked && send({ theme: "dark" }), onTaken: () => mark(null) });
    send({ show: "years" });
    for (const t of tabs) t.addEventListener("click", () => { mark(t); send({ show: t.dataset.show }); });
    night.addEventListener("change", () => send({ theme: night.checked ? "dark" : "light" }));
  }
}

// Compare: the range input is the control; the picture just follows it.
for (const frame of document.querySelectorAll(".compare-frame")) {
  const input = frame.querySelector("input");
  const set = () => frame.style.setProperty("--split", input.value + "%");
  input.addEventListener("input", set);
  set();
}

// The phone film plays only while on screen; with reduced motion it waits for its controls.
for (const v of document.querySelectorAll(".phone-film")) {
  if (still.matches) v.controls = true;
  new IntersectionObserver(([e]) => (e.isIntersecting && !still.matches ? v.play().catch(() => {}) : v.pause()), { threshold: 0.25 }).observe(v);
}
