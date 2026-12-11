import { startCover } from "./cover.js";
import { mountInstruments } from "./instruments.js";

// The cover's hint says what works on this device before the canvas draws it.
const hint = document.querySelector(".cover .open [data-text]");
if (hint && document.documentElement.classList.contains("curl") && matchMedia("(pointer: fine)").matches) hint.firstChild.nodeValue = "Scroll, or pull the corner";
startCover();
mountInstruments();

// Running head: hidden over the cover, then names the chapter you're in.
const head = document.querySelector(".running-head");
const where = head.querySelector(".where");
const cover = document.querySelector(".cover");
const back = document.querySelector(".back-cover");
let ticking = false;
const update = () => {
  ticking = false;
  const past = cover.getBoundingClientRect().bottom < 72;
  head.classList.toggle("away", !past || back.getBoundingClientRect().top < 60);
  head.classList.toggle("scrolled", past);
};
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
update();

const titled = [...document.querySelectorAll("[data-title]")];
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) where.textContent = e.target.dataset.title;
}, { rootMargin: "-20% 0px -75% 0px" });
titled.forEach((t) => io.observe(t));

// Leave the tab and the page folds a corner where you were.
const title = document.title;
document.addEventListener("visibilitychange", () => {
  document.title = document.hidden && where.textContent ? `Dog-eared at ${where.textContent}` : title;
});

console.log("%cYou’ve opened the binding.%c\nNo framework, no build step: what you see in Sources is what I wrote.\nThe page curl lives in assets/cover.js, and the logic behind every demo in assets/lib.js, with its tests.",
  "font: 600 15px Archivo, system-ui, sans-serif; color: #2440C2", "font: 13px system-ui, sans-serif");

// The Opal video plays only while it's on screen, and never by itself under Reduce Motion.
const video = document.querySelector("video[data-autoplay]");
if (video) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    video.controls = true;
  } else {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { video.preload = "auto"; video.play().catch(() => (video.controls = true)); }
      else video.pause();
    }, { threshold: 0.35 }).observe(video);
  }
}

// Reading: a spine you point at or tab to names itself under the shelf.
const shelf = document.querySelector(".shelf"), note = document.querySelector(".spine-note");
if (shelf && note) {
  const say = (li) => {
    if (!li?.dataset.author) { note.textContent = note.dataset.rest; return; }
    const pages = Math.round(parseInt(getComputedStyle(li).getPropertyValue("--p"), 10) / 10) * 10;
    note.replaceChildren(Object.assign(document.createElement("b"), { textContent: li.querySelector("b").textContent }),
      `, ${li.dataset.author}, ${li.dataset.year}. About ${pages} pages.`);
  };
  shelf.addEventListener("pointerover", (e) => say(e.target.closest("li")));
  shelf.addEventListener("pointerleave", () => say(null));
  shelf.addEventListener("focusin", (e) => say(e.target.closest("li")));
  shelf.addEventListener("focusout", () => say(null));
}
