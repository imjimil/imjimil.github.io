import { $, ink, canvas } from "../kit.js";

// The tank: the real constants, a file being read at 64 KiB per quarter millisecond, and a line of fixed speed.
const MiB = 1 << 20, CHUNK = 65536, HIGH = 8 * MiB, LOW = MiB, READ = 0.25;
const tank = $("#tank"), size = $("[data-size]", tank), speed = $("[data-speed]", tank), SPEEDS = [0, 5, 10, 20, 50, 80, 100, 200, 400, 800];
let wait = true;
const human = (b) => (b >= 1024 * MiB ? `${b / 1024 / MiB} GiB` : `${Math.round((b / MiB) * 10) / 10} MiB`);

function run(file, rate, span) {
  // rate: bytes per ms. Returns the queue over time, for the first `span` ms, and its peak.
  const pts = [[0, 0]];
  let t = 0, q = 0, read = 0, peak = 0;
  while (t < span) {
    if (read >= file) { const left = q / rate; pts.push([t + left, 0]); break; }
    if (wait && q > HIGH) { t += (q - LOW) / rate; q = LOW; pts.push([t, q]); continue; }
    t += READ; q = Math.max(0, q - rate * READ) + CHUNK; read += CHUNK;
    if (q > peak) peak = q;
    if (q > HIGH || read >= file || read % (16 * CHUNK) === 0) pts.push([t, q]);
  }
  return { pts, peak };
}
const redraw = canvas($("canvas", tank), (w) => (w < 560 ? 0.8 : 0.36), (c, w, h) => {
  const file = 2 ** size.value * MiB, rate = (SPEEDS[speed.value] * 1e6) / 8 / 1000;
  const span = Math.min((file / rate) * 1.04, (7.2 * MiB * 6.5) / rate), { pts } = run(file, rate, span), top = 10 * MiB, y = (b) => h - 26 - (b / top) * (h - 26);
  c.fillStyle = ink("paper"); c.fillRect(0, 0, w, h - 26);
  c.fillStyle = ink(wait ? "blue" : "pink"); c.beginPath(); c.moveTo(0, h - 26);
  for (const [t, b] of pts) c.lineTo((t / span) * w, Math.max(-4, y(b)));
  c.lineTo((Math.min(span, pts.at(-1)[0]) / span) * w, h - 26); c.fill();
  c.fillStyle = ink("ink"); c.font = "600 15px Anek";
  for (const [b, label] of [[HIGH, "Pause above 8 MiB"], [LOW, "Start again at 1 MiB"]]) { c.fillRect(0, y(b) - 1, w, 2); c.fillText(label, 10, y(b) - 8); }
  c.fillText("0", 0, h - 6); c.textAlign = "right"; c.fillText(`${(span / 1000).toPrecision(2)} seconds`, w, h - 6); c.textAlign = "left";
});
function show() {
  const file = 2 ** size.value * MiB, mbit = SPEEDS[speed.value], rate = (mbit * 1e6) / 8 / 1000, secs = file / rate / 1000;
  const { peak } = run(file, rate, wait ? (8 * MiB * 4) / rate : Infinity);
  $("[data-file]", tank).textContent = human(file); $("[data-link]", tank).textContent = `${mbit} Mbit/s`;
  $("[data-peak]", tank).textContent = human(peak);
  $("[data-said]", tank).textContent = `Sending ${human(file)} at ${mbit} Mbit/s takes ${secs < 90 ? Math.round(secs) + " seconds" : Math.round(secs / 60) + " minutes"} either way. ` + (wait ? "Make the file larger and that number stays where it is." : "Nearly all of the file is waiting in memory. The shape has left the top of the drawing.");
  for (const b of tank.querySelectorAll("[data-wait]")) b.setAttribute("aria-pressed", (b.dataset.wait === "1") === wait);
  size.setAttribute("aria-valuetext", human(file)); speed.setAttribute("aria-valuetext", `${mbit} megabits a second`);
  redraw();
}
tank.addEventListener("input", show);
tank.addEventListener("click", (e) => { if (e.target.dataset.wait) { wait = e.target.dataset.wait === "1"; show(); } });
show();

// The retired room code: a 32-bit string hash of both names, cut to its first six digits.
const ADJ = "Swift Bright Calm Bold Clear Cool Fast Fresh Gentle Grand Great Happy Kind Light Lucky Mighty Noble Proud Quick Quiet Sharp Smart Smooth Strong Sweet Tough Wise Young Zest Brave Daring Fierce".split(" ");
const NOUN = "Moth Eagle Tiger Shark Wolf Bear Fox Lion Hawk Falcon Raven Owl Deer Stag Dove Swan Phoenix Dragon Griffin Unicorn Pegasus Kraken Leviathan".split(" ");
const NAMES = ADJ.flatMap((a) => NOUN.map((n) => `${a} ${n}`)).sort(), codes = $("#codes"), a = $("[data-a]", codes), b = $("[data-b]", codes);
const room = (x, y) => {
  const s = x < y ? `${x}-${y}` : `${y}-${x}`;
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString().padStart(6, "0").slice(0, 6);
};
let rooms = null;
const all = () => {
  if (rooms) return rooms;
  rooms = new Map();
  NAMES.forEach((x, i) => { for (let j = i + 1; j < NAMES.length; j++) { const k = room(x, NAMES[j]); rooms.has(k) ? rooms.get(k).push([i, j]) : rooms.set(k, [[i, j]]); } });
  return rooms;
};
a.innerHTML = b.innerHTML = NAMES.map((n, i) => `<option value="${i}">${n}</option>`).join("");
function pair() {
  if (a.value === b.value) { $("[data-code]", codes).textContent = "None"; $("[data-count]", codes).textContent = "Two devices with the same name. Choose another."; $("[data-others]", codes).textContent = ""; return; }
  const code = room(NAMES[a.value], NAMES[b.value]), same = all().get(code), lo = Math.min(a.value, b.value), hi = Math.max(a.value, b.value);
  const rest = same.filter(([i, j]) => i !== lo || j !== hi);
  $("[data-code]", codes).textContent = code.slice(0, 3) + " " + code.slice(3);
  $("[data-count]", codes).innerHTML = `<b>${rest.length ? `${rest.length} other ${rest.length === 1 ? "pair" : "pairs"} would arrive in the same room.` : "No other pair has this code."}</b>`;
  $("[data-others]", codes).textContent = rest.map(([i, j]) => `${NAMES[i]} and ${NAMES[j]}`).join("; ") + (rest.length ? "." : " About half of all pairs are this lucky.");
}
const pick = ([i, j]) => { a.value = i; b.value = j; pair(); };
codes.addEventListener("change", pair);
$("[data-worst]", codes).addEventListener("click", () => pick([...all().values()].reduce((m, v) => (v.length > m.length ? v : m))[0]));
// Counting 270,480 pairs waits until the figure is near.
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); pick([...all().values()].find((v) => v.length === 3)[0]); } }, { rootMargin: "400px" }).observe(codes);
