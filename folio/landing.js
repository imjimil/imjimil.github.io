// Folio landing page: the turning book page in the hero, and the tour that follows the scroll.
const still = matchMedia("(prefers-reduced-motion: reduce)");

function page(cls) {
  const el = document.createElement("div");
  el.className = "page " + cls;
  el.innerHTML = '<div class="run-head">Pride and Prejudice</div><div class="flow"></div>' +
    '<div class="folio-line"><span></span><span></span></div>';
  el.querySelector(".flow").append(document.getElementById("chapter").content.cloneNode(true));
  return el;
}

function setupBook() {
  const book = document.getElementById("book");
  if (!book) return;
  const under = page("under");
  const front = page("front");
  const leaf = document.createElement("div");
  leaf.className = "leaf";
  const back = document.createElement("div");
  back.className = "back";
  leaf.append(front, back);
  book.append(under, leaf);

  let n = 0, count = 1;
  const show = (el, i) => {
    el.style.setProperty("--n", i);
    const [left, right] = el.querySelectorAll(".folio-line span");
    const rest = count - 1 - i;
    left.textContent = rest > 0 ? `${rest} min left in chapter` : "Last page in chapter";
    right.textContent = `p. ${i + 1} / 476`;
  };
  const measure = () => {
    const width = Math.round(book.clientWidth * 0.82);
    const gap = Math.round(book.clientWidth * 0.18);
    book.style.setProperty("--cw", width + "px");
    book.style.setProperty("--gap", gap + "px");
    const flow = front.querySelector(".flow");
    count = Math.max(1, Math.round((flow.scrollWidth + gap) / (width + gap)));
    n = Math.min(n, count - 1);
    show(front, n);
    show(under, (n + 1) % count);
  };
  addEventListener("resize", measure);
  document.fonts.ready.then(measure);
  measure();

  let busy = false;
  const finish = () => {
    n = (n + 1) % count;
    show(front, n);
    show(under, (n + 1) % count);
    book.classList.remove("turning");
    busy = false;
  };
  const turn = () => {
    if (busy) return;
    if (still.matches) return finish();
    busy = true;
    book.classList.add("turning");
  };
  leaf.addEventListener("animationend", (e) => { if (e.target === leaf) finish(); });

  // Turns on its own while in view, and waits again after the reader turns it.
  let timer;
  let visible = false;
  const schedule = (delay = 4200) => {
    clearTimeout(timer);
    if (visible && !still.matches && !document.hidden) timer = setTimeout(() => { turn(); schedule(); }, delay);
  };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(2600); }).observe(book);
  document.addEventListener("visibilitychange", () => schedule());

  book.addEventListener("click", () => { turn(); schedule(6000); });
  book.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") { e.preventDefault(); turn(); schedule(6000); }
  });
}

function setupTour() {
  const tour = document.getElementById("tour");
  if (!tour) return;
  const steps = [...tour.querySelectorAll(".step")];
  const screens = [...tour.querySelectorAll(".deck img")];
  // Narrow screens show the copy above the pinned phone; the stage is aria-hidden, the steps stay readable.
  const captions = document.createElement("div");
  captions.className = "captions";
  const dots = document.createElement("div");
  dots.className = "dots";
  for (const step of steps) {
    const caption = document.createElement("div");
    caption.className = "caption";
    caption.append(step.querySelector("h2").cloneNode(true), step.querySelector("p").cloneNode(true));
    captions.append(caption);
    dots.append(document.createElement("i"));
  }
  captions.append(dots);
  tour.querySelector(".stage").prepend(captions);
  const marks = [...captions.querySelectorAll(".caption"), ...dots.children];
  const activate = (i) => {
    tour.dataset.theme = steps[i].dataset.theme;
    steps.forEach((s, j) => s.classList.toggle("on", j === i));
    marks.forEach((m, j) => m.classList.toggle("on", j % steps.length === i));
    screens.forEach((s, j) => {
      s.classList.toggle("on", j === i);
      s.classList.toggle("past", j < i);
    });
  };
  activate(0);
  // A step is current while it crosses the middle of the viewport.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) activate(steps.indexOf(e.target));
  }, { rootMargin: "-50% 0px -50% 0px" });
  steps.forEach((s) => io.observe(s));
}

setupBook();
setupTour();
