const $ = (s, from = document) => from.querySelector(s), all = (s, from = document) => [...from.querySelectorAll(s)];
const dark = matchMedia("(prefers-color-scheme: dark)"), still = matchMedia("(prefers-reduced-motion: reduce)"), phone = matchMedia("(max-width: 640px)");
const look = () => `${phone.matches ? "-phone" : ""}-${dark.matches ? "dark" : "light"}`;
const base = $("script[src$='site.js']").getAttribute("src").replace("site.js", "");

// Recordings play while they are on screen, in the look of the page and made for its size. Without this script they have the browser's own controls.
const icons = { pause: "M3 2h4v14H3zM11 2h4v14h-4z", play: "M4 1.5v15l12-7.5z" };
const films = all("video[data-clip]").map((video) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pause";
  video.controls = false;
  video.after(button);
  const film = { video, wanted: !still.matches, seen: false };
  const draw = () => {
    button.innerHTML = `<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="currentColor" d="${film.wanted ? icons.pause : icons.play}"/></svg>`;
    button.setAttribute("aria-label", film.wanted ? "Pause the recording" : "Play the recording");
    button.classList.toggle("stopped", !film.wanted);
  };
  film.update = () => (film.wanted && film.seen ? video.play().catch(() => {}) : video.pause());
  film.dress = () => {
    video.poster = `${base}img/${video.dataset.clip}${look()}.webp`;
    video.src = `${base}video/${video.dataset.clip}${look()}.mp4`;
    film.update();
  };
  button.addEventListener("click", () => { film.wanted = !film.wanted; draw(); film.update(); });
  draw();
  film.dress();
  return film;
});
const watcher = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const film = films.find(({ video }) => video === entry.target);
    film.seen = entry.isIntersecting;
    film.update();
  }
}, { threshold: 0.35 });
films.forEach(({ video }) => watcher.observe(video));

// One window, several things it does.
const tabs = $("#tabs");
if (tabs) {
  const shows = all(".show");
  tabs.parentElement.classList.add("tabbed");
  tabs.hidden = false;
  tabs.setAttribute("role", "tablist");
  const buttons = shows.map((show) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = show.dataset.name;
    button.id = `tab-${show.id}`;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", show.id);
    show.setAttribute("role", "tabpanel");
    show.setAttribute("aria-labelledby", button.id);
    tabs.append(button);
    return button;
  });
  const choose = (index, focus) => {
    shows.forEach((show, i) => {
      show.hidden = i !== index;
      buttons[i].setAttribute("aria-selected", i === index);
      buttons[i].tabIndex = i === index ? 0 : -1;
    });
    const video = $("video", shows[index]);
    if (video.readyState) video.currentTime = 0;
    if (focus) buttons[index].focus();
    // Only sideways, so the page itself stays where it is.
    tabs.scrollTo({ left: buttons[index].offsetLeft - tabs.offsetLeft - 40, behavior: still.matches ? "auto" : "smooth" });
  };
  buttons.forEach((button, i) => {
    button.addEventListener("click", () => choose(i));
    button.addEventListener("keydown", ({ key }) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1 }[key];
      if (to !== undefined) choose((to + buttons.length) % buttons.length, true);
    });
  });
  choose(0);
}

const themes = $("#themes");
if (themes) {
  const form = $("form", themes), night = $("#night"), shot = $("img", themes);
  const wear = () => {
    const theme = form.elements.theme.value, tone = night.checked ? "dark" : "light";
    shot.src = `img/theme-${theme}${phone.matches ? "-phone" : ""}-${tone}.webp`;
    shot.alt = `A folder of pictures in the ${theme[0].toUpperCase() + theme.slice(1)} theme, ${tone}.`;
  };
  night.checked = dark.matches;
  form.addEventListener("change", wear);
  phone.addEventListener("change", wear);
  wear();
}

for (const query of [dark, phone]) query.addEventListener("change", () => films.forEach((film) => film.dress()));

// Copy buttons
for (const box of all(".cmd")) {
  const button = document.createElement("button"), text = $("pre", box);
  button.type = "button";
  button.textContent = "Copy";
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text.textContent);
      button.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(text);
      button.textContent = "Press ⌘C";
    }
    setTimeout(() => (button.textContent = "Copy"), 2000);
  });
  box.append(button);
}

// Search in the docs
const find = $(".find");
if (find) {
  const found = $(".found"), root = find.dataset.root;
  let pages;
  find.addEventListener("input", async () => {
    pages ??= fetch(`${root}search.json`).then((answer) => answer.json());
    const list = await pages, words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = !words.length ? [] : list.filter((page) => words.every((word) => page.text.toLowerCase().includes(word)))
      .sort((a, b) => words.some((w) => b.title.toLowerCase().includes(w)) - words.some((w) => a.title.toLowerCase().includes(w)));
    found.replaceChildren(...hits.slice(0, 8).map((page) => Object.assign(document.createElement("a"), { href: `${root}${page.id}/`, textContent: page.title })));
    if (words.length && !hits.length) found.append(Object.assign(document.createElement("p"), { textContent: "Nothing found. Try another word." }));
  });
}
// On a phone the list of topics starts closed.
if (matchMedia("(max-width: 899px)").matches) $(".topics details")?.removeAttribute("open");

// A phone can't run a Mac app, so it passes the link on instead.
if (navigator.share && matchMedia("(hover: none) and (pointer: coarse)").matches) {
  for (const button of all(".get .button")) {
    button.textContent = "Send it to your Mac";
    button.addEventListener("click", (event) => {
      event.preventDefault();
      navigator.share({ title: "Filefolk", url: "https://imjimil.github.io/filefolk/" }).catch(() => {});
    });
  }
}
