import * as G from "../geo.js";
import { $, still } from "../kit.js";

// --- Recorded stops: crasher killed itself at each one, then Journal.recover ran. ---
// Files are [who, where, name]. "copy" is the new version, "old" the one being replaced, "source" the original.
const TEMP = ".filefolk-…", a = ["source", 0, "report"], old = ["old", 1, "report"], temp = ["copy", 1, TEMP], placed = ["copy", 1, "report"];
const trashed = ["old", 2, "report"], aside = ["old", 1, ".filefolk-…"];
const T = `temporary ${TEMP}`, P = `placing   ${TEMP} as report`, D = "placed    report", R = "removing  report", A = `aside     ${TEMP}`;
// Each stop: label, colour, files, new journal line, what happened, files after recovery, what the restart did.
const cleaned = "The restart deletes the temporary copy. The old report stays, and the original was never touched.";
const undone = "The name is still taken by the old file, so the restart deletes the temporary copy. The old report stays, and the original was never touched.";
const start = (to) => [
  ["note", "ink", [a, old], T, "The journal names the temporary file it is about to make. Nothing has been copied.", [a, old], "Nothing had been made, so there is nothing to clean up. Both files are where they were."],
  ["copy", "blue", [a, temp, old], "", `The copy is complete, under a temporary name. The old report is still in place on ${to}.`, [a, old], cleaned],
];
const withTrash = (to) => [...start(to),
  ["note", "paper", [a, temp, old], P, "The journal says which file is about to become report, and that line is forced to the disk.", [a, old], undone],
  ["Trash", "green", [a, temp, trashed], "", `The old report is in the Trash and the new one still has its temporary name. Nothing on ${to} is called report.`, [a, placed, trashed], "The name is free, so the restart finishes the job: the temporary copy becomes report."],
  ["rename", "blue", [a, placed, trashed], "", "The copy has its final name. The journal has not caught up yet.", [a, placed, trashed], "The temporary file is no longer there, so its rename must have happened. Nothing to do."],
  ["note", "ink", [a, placed, trashed], D, "The journal says the new report is in place.", [a, placed, trashed], "The new report is in place and the old one is in the Trash. Nothing to do."],
];
const last = [
  ["note", "paper", R, "The new report has been flushed to its drive, and the journal says the original is about to go.", "The original is still on drive A. The journal expected it to be gone, so the restart reports it and leaves it alone."],
  ["remove", "pink", "", "The original is gone. All that was left was to delete the journal.", "The move had finished. Only the journal is cleaned up."],
];
const ending = (rest) => last.map(([label, colour, line, did, then], i) => { const files = i ? rest : [a, ...rest]; return [label, colour, files, line, did, files, then]; });
const bare = "The move ends as a copy: the original is also still on drive A.";
const moving = (stops) => stops.map((s) => (s[5].includes(placed) ? [...s.slice(0, 6), `${s[6]} ${bare}`] : s));
const RUNS = [
  { name: "Copy on one drive", places: ["Folder A", "Folder B", "Trash"], stops: withTrash("folder B") },
  { name: "Move to another drive", places: ["Drive A", "Drive B", "B’s Trash"], stops: [...moving(withTrash("drive B")), ...ending([placed, trashed])] },
  { name: "Move, no Trash there", places: ["Drive A", "Drive B"], stops: [...moving([...start("drive B"),
    ["note", "ink", [a, temp, old], A, "This drive has no Trash. The journal names a second temporary file, where the old report will wait.", [a, old], cleaned],
    ["note", "paper", [a, temp, old], P, "The journal says which file is about to become report, and that line is forced to the disk.", [a, old], undone],
    ["set aside", "green", [a, temp, aside], "", "Both versions have temporary names. Nothing on drive B is called report.", [a, placed], "The name is free, so the restart finishes the job. The new report takes its place and the old one, which you agreed to replace, is deleted."],
    ["rename", "blue", [a, placed, aside], "", "The new report is in place. The journal has not caught up yet.", [a, placed, ["old", 1, "report (2)"]], "The journal cannot prove the new report is in place, so the old one is brought back as report (2). Nothing is lost, and there is one file too many."],
    ["note", "ink", [a, placed, aside], D, "The journal says the new report is in place.", [a, placed], "Now there is proof, so the old file is deleted."],
    ["delete", "green", [a, placed], D, "The old report has been deleted, as agreed.", [a, placed], "The new report is in place. Nothing to do."],
  ]), ...ending([placed])] },
];

const root = $("#kill"), runs = $("[data-runs]", root), steps = $("[data-steps]", root), slide = $("[data-slide]", root), disk = $("[data-disk]", root), go = $("[data-restart]", root);
let run = 1, restarted = false;
runs.innerHTML = RUNS.map((r) => `<button type="button">${r.name}</button>`).join("");
const picks = [...runs.children];

// A column of land with wandering sides. Straight where it meets the frame.
function column(x0, x1, y0, y1, w, colour, warp, flat) {
  const pts = [], line = (ax, ay, bx, by) => { for (let s = 0; s < 14; s++) { const x = ax + ((bx - ax) * s) / 14, y = ay + ((by - ay) * s) / 14, q = warp(x, y); pts.push(`${(x < 1 || x > w - 1 ? x : q[0]).toFixed(1)} ${(y <= y0 || flat ? y : q[1]).toFixed(1)}`); } };
  line(x0, y0, x1, y0); line(x1, y0, x1, y1); line(x1, y1, x0, y1); line(x0, y1, x0, y0);
  return `<path d="M${pts.join("L")}Z" fill="var(--${colour})"/>`;
}
function drawSteps(stops, at) {
  const w = steps.clientWidth, h = 74, cell = w / stops.length, warp = G.makeWarp(0.22);
  steps.setAttribute("viewBox", `0 0 ${w} ${h}`);
  steps.innerHTML = stops.map(([label, colour], i) => column(i * cell, (i + 1) * cell, i < at ? 0 : h - 16, h, w, colour, warp, true)
    + (i < at ? `<text x="${(i + 0.5) * cell}" text-anchor="middle" fill="var(--${colour === "ink" ? "paper" : "ink"})"><tspan y="${cell > 74 ? 34 : 45}" font-size="22" font-weight="750">${i + 1}</tspan>${cell > 74 ? `<tspan x="${(i + 0.5) * cell}" y="56" font-size="16" font-weight="600">${label}</tspan>` : ""}</text>` : "")).join("");
  slide.style.cssText = `display:block;width:${w - cell + 30}px;margin-left:${cell / 2 - 15}px`; // the thumb sits under its step
}

const shown = {};
for (const [who, version] of [["source", "new"], ["copy", "new"], ["old", "old"]]) {
  const el = shown[who] = document.createElement("div"), dark = version === "new";
  el.style.cssText = `position:relative;padding:.6rem .7rem .45rem;margin-top:.6rem;line-height:1.15;background:var(--${dark ? "ink" : "paper"});color:var(--${dark ? "paper" : "ink"})`;
  el.innerHTML = `<b style="font-weight:700;white-space:nowrap"></b><br>${version}`;
}
function draw(move) {
  const { places, stops } = RUNS[run], at = +slide.value, stop = stops[at - 1], files = stop[restarted ? 5 : 2];
  const before = move && !still.matches && Object.values(shown).filter((el) => el.isConnected).map((el) => [el, el.getBoundingClientRect()]);
  const lines = stops.slice(0, at).map((s) => s[3]).filter(Boolean), most = stops.filter((s) => s[3]).length;

  disk.innerHTML = `<svg aria-hidden="true" style="position:absolute;inset:0;height:100%;max-width:none"></svg>
    <div style="position:relative;display:grid;grid-template-columns:repeat(${places.length},minmax(0,1fr))">${places.map((p) => `<div style="padding:1rem clamp(.55rem,2vw,1.4rem) 1.6rem;min-height:12.6rem"><p style="font-weight:700;font-size:1.25rem">${p}</p></div>`).join("")}</div>
    <div style="position:relative;color:var(--paper);padding:1rem clamp(.55rem,2vw,1.4rem) 1.1rem;min-height:${3.6 + most * 1.5}rem"><p style="font-weight:700;font-size:1.25rem;margin-bottom:.4rem">Journal</p><p style="font:400 .9375rem/1.5rem Spline Mono,monospace;white-space:pre-wrap">${restarted ? "deleted" : lines.join("\n")}</p></div>`;
  const [svg, land] = disk.children;
  files.forEach(([who, where, name]) => { $("b", shown[who]).textContent = name; land.children[where].append(shown[who]); });
  const w = disk.clientWidth, h = land.offsetHeight, H = disk.offsetHeight, warp = G.makeWarp(w < 560 ? 0.2 : 0.45);
  svg.setAttribute("viewBox", `0 0 ${w} ${H}`);
  svg.innerHTML = `<path d="M0 ${h - 24}H${w}V${H}H0Z" fill="var(--ink)"/>` + places.map((_, i) => column((i * w) / places.length, ((i + 1) * w) / places.length, 0, h - 6, w, ["pink", "blue", "green"][i], warp)).join("");
  drawSteps(stops, at);

  if (before) for (const [el, was] of before) {
    el.getAnimations().forEach((x) => x.cancel());
    if (!el.isConnected) continue;
    const now = el.getBoundingClientRect(), dx = was.left - now.left, dy = was.top - now.top;
    if (dx || dy) el.animate([{ transform: `translate(${dx}px,${dy}px)`, zIndex: 2 }, { transform: "none", zIndex: 2 }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  picks.forEach((b, i) => b.setAttribute("aria-pressed", i === run));
  slide.setAttribute("aria-valuetext", `${at} of ${stops.length}, ${stop[0]}`);
  $("[data-where]", root).textContent = `Force quit after step ${at} of ${stops.length}`;
  $("[data-said]", root).textContent = restarted ? `Restarted. ${stop[6]}` : stop[4];
  go.textContent = restarted ? "Show the crash again" : "Restart";
}
const to = (step) => { slide.value = step; restarted = false; draw(true); };
slide.addEventListener("input", () => to(slide.value));
picks.forEach((b, i) => b.addEventListener("click", () => { run = i; slide.max = RUNS[i].stops.length; to(i === 2 ? 6 : 4); }));
go.addEventListener("click", () => { restarted = !restarted; draw(true); });
// The strip can be dragged too. The slider under it is the same control for a keyboard.
const pull = (e) => { const r = steps.getBoundingClientRect(), n = RUNS[run].stops.length, step = Math.min(n, Math.max(1, Math.ceil(((e.clientX - r.left) / r.width) * n))); if (step !== +slide.value || restarted) to(step); };
steps.addEventListener("pointerdown", (e) => { steps.setPointerCapture(e.pointerId); pull(e); });
steps.addEventListener("pointermove", (e) => { if (steps.hasPointerCapture(e.pointerId)) pull(e); });

slide.max = RUNS[run].stops.length;
slide.value = 4;
let w = 0;
new ResizeObserver(() => { if (disk.clientWidth !== w) { w = disk.clientWidth; draw(); } }).observe(disk);
document.fonts.ready.then(() => draw());
