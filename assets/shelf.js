// The bookshelf: a second map, where a book's territory is as large as the book is long.
import * as G from "./geo.js";
import { INKS } from "./atlas.js";

const AT = [[.24, .22], [.70, .14], [.92, .38], [.66, .42], [.12, .56], [.38, .56], [.86, .66], [.58, .68], [.08, .86], [.34, .87], [.74, .92]];

export async function startShelf(figure) {
  await document.fonts.load("700 20px Anek");
  const list = figure.querySelector("ul"), note = figure.querySelector("figcaption");
  const books = [...list.children].map((li) => ({ li, title: li.textContent, pages: +li.dataset.pages, by: li.dataset.by }));
  const total = books.reduce((s, b) => s + b.pages, 0), pen = document.createElement("canvas").getContext("2d");
  let W = 0;

  const draw = () => {
    W = list.clientWidth;
    const H = Math.round(W * (W < 480 ? 1.25 : 0.92)), warp = G.makeWarp(W < 480 ? 0.45 : 0.6), frame = [0, 0, W, H];
    const sites = books.map((b, i) => ({ x: AT[i][0] * W, y: AT[i][1] * H, w: 0, target: (b.pages / total) * W * H }));
    G.relax(sites, frame, 700);
    const polys = G.cells(sites, frame);
    // The section behind this map is blue, so the edge of the map may not be: ink stands in where three colours run out.
    const { colour } = G.solve(G.neighbours(polys), 4);
    const paint = (c) => (INKS[c] === "blue" ? "paper" : INKS[c]);
    list.style.height = H + "px";
    list.querySelector("svg")?.remove();
    list.insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${polys.map((p, i) => `<path data-i="${i}" style="fill:var(--${paint(colour[i])})" d="${G.outline(p, i, warp)}"/>`).join("")}</svg>`);
    books.forEach((b, i) => {
      // Try every way of breaking the title into lines and keep the largest that fits.
      const words = b.title.split(" "), poly = polys[i];
      let best = null;
      pen.font = "700 100px Anek";
      for (let lines = 1; lines <= Math.min(5, words.length); lines++) {
        const width = Math.max(pen.measureText(b.title).width / lines, ...words.map((w) => pen.measureText(w).width));
        const rows = [[]];
        for (const w of words) {
          const row = rows.at(-1);
          if (row.length && pen.measureText([...row, w].join(" ")).width > width * 1.12) rows.push([w]); else row.push(w);
        }
        const wide = Math.max(...rows.map((r) => pen.measureText(r.join(" ")).width)), high = rows.length * 92;
        const f = G.fitBox(poly, wide / high, 13);
        if (f && (!best || f.h / high > best.k)) best = { k: f.h / high, f, text: rows.map((r) => r.join(" ")).join("\n") };
      }
      const [x, y] = warp(best.f.x, best.f.y);
      b.button.textContent = best.text;
      b.button.style.fontSize = Math.min(34, Math.max(12, best.k * 96)).toFixed(1) + "px";
      b.li.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
    });
  };

  const tell = (b) => { note.textContent = `${b.title}, ${b.by}. ${b.pages} pages.`; };
  for (const b of books) {
    b.button = document.createElement("button");
    b.button.type = "button";
    b.button.setAttribute("aria-label", b.title);
    b.li.replaceChildren(b.button);
    b.button.addEventListener("focus", () => tell(b));
  }
  list.addEventListener("pointerover", (e) => {
    const b = books[e.target.dataset?.i] ?? books.find((x) => x.button === e.target);
    if (b) tell(b);
  });
  list.addEventListener("click", (e) => { const b = books[e.target.dataset?.i]; if (b) tell(b); });
  figure.classList.add("live");
  new ResizeObserver(() => { if (list.clientWidth !== W) draw(); }).observe(list);
}
