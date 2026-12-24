import { $ } from "../kit.js";
// Twelve plays from the app's sample, the night of 3 January 2023: seconds from midnight, by the correct reading.
const PLAYS = [[-263, -251, "Late Blue"], [-251, -234, "River Static"], [-234, -34, "Lights River"], [-34, 163, "June Home"], [163, 332, "Echo Signal"], [332, 503, "Home Road"], [502, 736, "Lights Slow"], [736, 964, "Morning Home"], [964, 1201, "Harbour Harbour"], [1201, 1418, "Blue Lights"], [1418, 1619, "Lights River"], [1619, 1810, "Lights Slow"]];
const root = $("#night"), strip = $("[data-strip]", root), FROM = -420, TO = 2160, at = (s) => ((s - FROM) / (TO - FROM)) * 100;
strip.style.cssText = "position:relative;background:var(--paper);padding:2.2rem 0 .6rem;overflow:hidden";
strip.innerHTML = `<div style="position:absolute;top:0;bottom:0;left:${at(0)}%;width:3px;background:var(--ink)"></div><b style="position:absolute;top:.5rem;left:calc(${at(0)}% + .6rem)">Midnight</b>` +
  PLAYS.map(([, , n]) => `<div style="position:relative;height:1.75rem"><i style="position:absolute;top:2px;bottom:2px;transition:left .45s,background-color .2s"></i><span style="position:absolute;top:.2rem;white-space:nowrap;font-size:15px;background:var(--paper);transition:left .45s">${n}</span></div>`).join("");
const rows = [...strip.children].slice(2), clock = (s) => `${Math.floor(s / 60)} min ${s % 60} s`;
function show(end) {
  let before = 0, after = 0, moved = 0;
  PLAYS.forEach(([s, e], i) => {
    const from = end ? s : e, len = e - s, [bar, name] = rows[i].children;
    from < 0 ? (before += len) : (after += len);
    if (!end && s < 0 !== e < 0) moved++;
    bar.style.left = at(from) + "%"; bar.style.width = at(from + len) - at(from) + "%"; bar.style.background = `var(--${from < 0 ? "blue" : "marigold"})`;
    // Late rows keep their names on the left, where there is room.
    const late = at(from + len) > 66;
    name.style.left = late ? `calc(${at(from)}% - .5rem)` : `calc(${at(from + len)}% + .5rem)`; name.style.transform = late ? "translateX(-100%)" : "";
  });
  $("[data-before]", root).textContent = clock(before); $("[data-after]", root).textContent = clock(after);
  $("[data-said]", root).textContent = end ? "June Home began 34 seconds before midnight, so it belongs to the evening." : `Every song has slid later by its own length. ${moved === 1 ? "June Home has" : moved + " songs have"} changed day.`;
  for (const b of root.querySelectorAll("button")) b.setAttribute("aria-pressed", (b.dataset.end === "1") === end);
}
root.addEventListener("click", (e) => { if (e.target.dataset.end) show(e.target.dataset.end === "1"); });
show(true);
