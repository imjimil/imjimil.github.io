// Opal landing page: the hero video's search chips, the search tour, the light/dark compare and lazy videos.
const still = matchMedia("(prefers-reduced-motion: reduce)");

// Nav gets a hairline once the page moves.
const nav = document.querySelector(".nav-wrap");
const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Hero: the chips follow the recorded searches, and a click jumps the video to one.
const demo = document.getElementById("demo");
const chips = [...document.querySelectorAll(".query")];
if (demo) {
  const sync = () => {
    const t = demo.currentTime;
    for (const c of chips) {
      const at = +c.dataset.at, until = +c.dataset.until;
      const on = t >= at && t < until;
      c.classList.toggle("on", on);
      c.setAttribute("aria-pressed", on);
      c.querySelector(".meter").style.setProperty("--p", on ? (t - at) / (until - at) : 0);
    }
    if (!demo.paused) requestAnimationFrame(sync);
  };
  demo.addEventListener("play", () => requestAnimationFrame(sync));
  demo.addEventListener("seeked", sync);
  for (const c of chips) {
    c.addEventListener("click", () => {
      demo.currentTime = +c.dataset.at;
      demo.play().catch(() => {});
    });
  }
  // Play only while on screen; with reduced motion, wait for a chip click.
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !still.matches) demo.play().catch(() => {});
    else if (!e.isIntersecting) demo.pause();
  }, { threshold: 0.25 }).observe(demo);
  sync();
}

// Search tour: the step nearest the middle of the screen picks the screenshot.
const steps = [...document.querySelectorAll(".step")];
const shots = [...document.querySelectorAll(".tour-stage img")];
const show = (i) => {
  steps.forEach((s, j) => s.classList.toggle("on", j === i));
  shots.forEach((s, j) => s.classList.toggle("on", j === i));
};
const tourIo = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) show(steps.indexOf(e.target));
}, { rootMargin: "-45% 0px -45% 0px" });
steps.forEach((s) => tourIo.observe(s));

// Light/dark compare: the range input is the control; the picture just follows it.
for (const frame of document.querySelectorAll(".compare-frame")) {
  const input = frame.querySelector("input");
  const set = () => frame.style.setProperty("--split", input.value + "%");
  input.addEventListener("input", set);
  set();
}

// Lazy videos start loading near the screen and play only while visible.
for (const v of document.querySelectorAll("video[data-lazy]")) {
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      if (v.preload === "none") v.preload = "auto";
      if (!still.matches) v.play().catch(() => {});
    } else v.pause();
  }, { rootMargin: "200px 0px", threshold: 0.01 }).observe(v);
}

// With reduced motion nothing plays by itself, so give the videos their controls.
if (still.matches) document.querySelectorAll("video").forEach((v) => (v.controls = true));
