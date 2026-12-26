const $ = (s, from = document) => from.querySelector(s), all = (s, from = document) => [...from.querySelectorAll(s)];
const dark = matchMedia("(prefers-color-scheme: dark)"), still = matchMedia("(prefers-reduced-motion: reduce)");
const mode = () => (dark.matches ? "dark" : "light");

// The birds: cut a file out of the tail, paste it onto the chick, take it back.
const hero = $("#hero");
if (hero) {
  const say = $("#say"), chick = $(".chick"), buttons = { x: $("#cut"), v: $("#paste"), z: $("#undo") };
  const feathers = all(".feather"), done = [];
  let held = null;
  const name = (feather) => `“${feather.dataset.name}”`;
  const left = () => feathers.filter((feather) => !feather.matches(".held, .given"));

  const show = (text) => {
    buttons.x.disabled = !!held || !left().length;
    buttons.v.disabled = !held;
    buttons.z.disabled = !held && !done.length;
    say.textContent = text;
  };
  const actions = {
    x(feather = left().at(-1)) {
      if (held || !feather || !left().includes(feather)) return;
      held = feather;
      feather.classList.add("held");
      show(`Cut ${name(feather)}. Now paste it.`);
    },
    v() {
      if (!held) return;
      held.classList.replace("held", "given");
      done.push(held);
      chick.classList.remove("hop");
      void chick.getBoundingClientRect(); // starts the hop again
      chick.classList.add("hop");
      const text = left().length ? `Moved ${name(held)} to the chick.` : "A full tail! Undo still knows every step.";
      held = null;
      show(text);
    },
    z() {
      const feather = held ?? done.pop();
      if (!feather) return;
      const text = held ? `Put ${name(feather)} back.` : `Undid moving ${name(feather)}.`;
      held = null;
      feather.classList.remove("held", "given");
      show(text);
    },
  };
  const press = (key, feather) => {
    const button = buttons[key], hadFocus = document.activeElement === button;
    actions[key](feather);
    // A button that has just been switched off would lose the keyboard's place.
    if (hadFocus && button.disabled) (Object.values(buttons).find((other) => !other.disabled))?.focus();
  };
  for (const key in buttons) buttons[key].addEventListener("click", () => press(key));
  for (const feather of feathers) feather.addEventListener("click", () => (held === feather ? press("v") : press("x", feather)));

  let isSeen = true;
  new IntersectionObserver(([entry]) => (isSeen = entry.isIntersecting), { threshold: 0.3 }).observe(hero);
  addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || !buttons[key] || buttons[key].disabled) return;
    if (!isSeen || !getSelection().isCollapsed) return;
    event.preventDefault();
    buttons[key].classList.add("down");
    setTimeout(() => buttons[key].classList.remove("down"), 140);
    press(key);
  });
  show(say.textContent);
}

// Recordings play while they are on screen, in the look of the page. Without this script they have the browser's own controls.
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
    video.poster = `img/${video.dataset.clip}-${mode()}.webp`;
    video.src = `video/${video.dataset.clip}-${mode()}.mp4`;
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

const themes = $("#themes");
if (themes) {
  const form = $("#swatches"), night = $("#night"), shot = $("#theme-shot");
  const wear = () => {
    const theme = form.elements.theme.value;
    themes.dataset.theme = theme;
    themes.classList.toggle("dark-look", night.checked);
    shot.src = `img/theme-${theme}-${night.checked ? "dark" : "light"}.webp`;
    shot.alt = `A folder of pictures in the ${theme[0].toUpperCase() + theme.slice(1)} theme, ${night.checked ? "dark" : "light"}.`;
  };
  night.checked = dark.matches;
  form.addEventListener("change", wear);
  wear();
}

dark.addEventListener("change", () => films.forEach((film) => film.dress()));

$("#copy")?.addEventListener("click", async ({ target }) => {
  try {
    await navigator.clipboard.writeText($("#cmd").textContent);
    target.textContent = "Copied";
  } catch {
    getSelection().selectAllChildren($("#cmd"));
    target.textContent = "Press ⌘C";
  }
  setTimeout(() => (target.textContent = "Copy"), 2000);
});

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
