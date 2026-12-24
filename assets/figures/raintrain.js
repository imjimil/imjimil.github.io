import { $, canvas, ink, loop, still } from "../kit.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const ease = (a, b, dt, s) => a + (b - a) * (1 - Math.exp(-dt * s));

// --- Toronto, 36 hours from midnight on Wednesday 23 December 2026, as saved from Open-Meteo ---
const H = {
  temp: [5.2, 4.7, 5, 4.4, 4.2, 4.9, 5, 4.5, 4.6, 5, 7.2, 8.5, 8.7, 9, 7.7, 8.6, 9.1, 9.5, 10, 10.3, 10.6, 10.6, 10.6, 11.1, 11, 11.1, 11.9, 12.5, 13, 13.3, 13.4, 13, 10.8, 7.8, 6, 5.3],
  feels: [1.8, 1.1, 1.4, 0.9, 0.5, 1.2, 1.2, 0.4, 0.4, 1.2, 3.2, 4.3, 5, 5, 4.6, 6.5, 6.7, 7, 7.7, 7.7, 7.9, 7.9, 8.9, 9.6, 10.4, 9.9, 10.1, 9.7, 9.6, 9.7, 9.5, 8.8, 6.3, 2.8, 0.5, -1.9],
  code: [0, 0, 0, 3, 3, 3, 3, 3, 3, 2, 3, 3, 3, 51, 61, 61, 61, 61, 61, 61, 61, 55, 51, 61, 63, 61, 51, 61, 3, 61, 61, 3, 51, 51, 55, 0],
  rain: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.1, 2.4, 2, 1.8, 1.5, 2, 2, 1.9, 1, 0.1, 2, 3.6, 1.9, 0.2, 1.65, 0, 1.8, 1.8, 0, 0.4, 0.4, 1.1, 0],
  chance: [1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 5, 43, 85, 88, 85, 60, 75, 83, 89, 89, 72, 61, 59, 52, 66, 52, 51, 47, 57, 63, 48, 34, 37, 4],
  cloud: [10, 9, 8, 99, 99, 99, 98, 99, 83, 53, 98, 99, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 96, 100, 100, 100, 10],
  wind: [9.4, 10, 10.8, 10, 10.1, 10.8, 11.3, 12.9, 13, 12, 14.4, 16.2, 14.6, 18.5, 14.2, 10.5, 13.8, 14.6, 14.2, 16.9, 17.8, 18.1, 10.3, 10.6, 3.9, 7.8, 12.3, 22.1, 24.7, 27.7, 30.3, 33.4, 26.9, 25.7, 26.4, 36],
  from: [69, 64, 64, 64, 66, 76, 71, 75, 62, 32, 64, 69, 86, 88, 94, 95, 109, 110, 125, 114, 108, 107, 89, 130, 123, 79, 108, 146, 158, 168, 171, 224, 242, 236, 229, 233],
  humidity: [75, 71, 74, 76, 74, 73, 70, 69, 68, 71, 66, 62, 69, 74, 91, 95, 95, 95, 95, 94, 94, 95, 93, 94, 94, 93, 89, 93, 87, 88, 90, 94, 84, 83, 82, 74],
};
const SUN = [[7.8, 16.733], [31.817, 40.75]], LAST = 35;

// --- Ported from raintrain src/weather.js and src/words.js, for the fields this street needs ---
const wet = (i) => H.code[i] >= 51;
const nextWet = (i, ahead) => { for (let j = i; j < Math.min(LAST + 1, i + ahead); j++) if (wet(j) && H.chance[j] >= 30) return j; return -1; };
function sample(x) {
  const a = Math.floor(x), b = Math.min(a + 1, LAST), i = clamp(Math.round(x), 0, LAST);
  const mix = (key) => lerp(H[key][a], H[key][b], x - a);
  const w = { i, x, temp: mix("temp"), feels: mix("feels"), cloud: mix("cloud"), wind: mix("wind"), humidity: mix("humidity"), chance: H.chance[i], from: H.from[i], rain: wet(i) ? Math.max(0.1, H.rain[i]) : 0 };
  const s = -Math.sin((w.from * Math.PI) / 180), [rise, set] = SUN[i < 24 ? 0 : 1], night = 24 - (set - rise);
  w.push = w.wind * (Math.abs(s) < 0.4 ? 0.4 * (Math.sign(s) || 1) : s);
  w.daylight = clamp(Math.min(x - rise, set - x) / 0.9 + 0.5, 0, 1);
  w.low = clamp(1 - Math.min(Math.abs(x - rise), Math.abs(x - set)) / 1.4, 0, 1) ** 0.6 * (w.rain ? 0 : w.cloud > 65 ? 0.55 : 1);
  w.sunK = (x - rise) / (set - rise); w.moonK = x < rise ? (x - rise + night) / night : (x - set) / night;
  w.hidden = w.cloud > 88 || w.rain > 0;
  w.soaked = H.rain.slice(Math.max(0, i - 5), i + 1).reduce((t, v) => t + v, 0);
  w.umbrella = nextWet(i, 4) >= 0; w.dries = !w.rain && nextWet(i, 3) < 0 && w.humidity < 88;
  return w;
}
const menu = (f) => (f >= 25 ? "Ice cream" : f >= 18 ? "Lemonade" : f >= 8 ? "Coffee" : f >= -5 ? "Soup" : "More soup");
const outfit = (f) => (f >= 26 ? 0 : f >= 17 ? 1 : f >= 9 ? 2 : f >= -2 ? 3 : 4);
const clock = (h) => { const n = h % 24; return n === 0 ? "midnight" : n === 12 ? "noon" : n < 12 ? `${n} am` : `${n - 12} pm`; };
function headline(w) { // the rules these 36 hours can reach, in the app's order
  let end = w.i; while (end < LAST && wet(end)) end++;
  const next = nextWet(w.i, 12), night = w.daylight < 0.5;
  if (w.rain) return end - w.i > 16 ? "Rain, and settling in." : `Rain until ${clock(end)}.`;
  if (next >= 0) return `Umbrella by ${clock(next)}.`;
  if (night && w.cloud < 30) return "Clear night. Look up.";
  return w.feels < 3 ? "Big coat, dry shoes." : "Coat, no umbrella.";
}

// --- The street ---
{
  const root = $("#street"), el = $("canvas", root), slide = $("input", root), said = $("[data-said]", root), lead = $("[data-lead]", root);
  const GAP = 96, hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const clouds = [2, 7, 4, 9, 0, 5, 3, 8, 1, 6].map((spot, i) => ({ spot, need: (i + 0.35) / 10, y: 0, v: 0 })); // y: 1 is down, 0 is hidden
  const walkers = [[0.1, 1, "blue"], [0.48, -1, "marigold"], [0.8, 1, "green"]].map(([at, dir, coat]) => ({ at, dir, coat, far: 0 }));
  const now = { dry: 1, brolly: 0, sun: 0, moon: 0, face: 1, far: 0, up: 0 };
  let h = 9, want = 9, told = 9, unit = 1;

  function settle(dt, moved, w) { // springs and easing rates from the app; dt of null means at once
    const go = (key, to, s) => (now[key] = dt === null ? to : ease(now[key], to, dt, s));
    let rest = Math.abs(go("dry", +w.dries, 6) - w.dries) + Math.abs(go("brolly", +w.umbrella, 3) - w.umbrella) + Math.abs(go("up", +(w.rain > 0 && w.wind < 60), 8) - (w.rain > 0));
    const sun = +(w.sunK > -0.02 && w.sunK < 1.02 && !w.hidden), moon = +(w.daylight < 0.5 && !w.hidden), face = Math.sin((w.from * Math.PI) / 180);
    rest += Math.abs(go("sun", sun, 4) - sun) + Math.abs(go("moon", moon, 4) - moon) + Math.abs(go("face", face, 3) - face);
    for (const c of clouds) {
      const to = +(w.cloud / 100 > c.need);
      if (dt === null) { c.y = to; c.v = 0; } else { c.v += ((to - c.y) * 22 - c.v * 7.5) * dt; c.y += c.v * dt; }
      rest += Math.abs(c.y - to) + Math.abs(c.v);
    }
    now.far += moved;
    for (const p of walkers) p.far += moved * p.dir * (w.rain ? 1.5 : 1);
    return rest;
  }

  const redraw = canvas(el, (w) => (w < 560 ? 1.16 : 0.6), (c, W, T) => {
    const phone = W < 560, u = (unit = W / (phone ? 560 : 800)), w = W / u, t = T / u, g = t - 178, s = sample(h);
    const C = Object.fromEntries(["pink", "marigold", "green", "blue", "ink", "paper"].map((n) => [n, ink(n)]));
    const darkMode = matchMedia("(prefers-color-scheme: dark)").matches, BLACK = darkMode ? C.paper : C.ink, WHITE = darkMode ? C.ink : C.paper;
    const night = s.daylight < 0.5, dir = Math.sign(s.push) || 1, blow = clamp(s.wind / 45, 0, 1);
    const box = (x, y, a, b, f) => { c.fillStyle = f; c.fillRect(x, y, a, b); };
    const poly = (f, ...p) => { c.fillStyle = f; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.fill(); };
    const disc = (x, y, r, f, a = 0, b = 7) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, a, b); c.fill(); };
    const text = (str, x, y, px, f, align = "center", weight = 750) => { c.font = `${weight} ${Math.max(15, px * u) / u}px Anek`; c.textAlign = align; c.fillStyle = f; c.fillText(str, x, y); };
    const line = (f, wide, ...p) => { c.strokeStyle = f; c.lineWidth = wide; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); };
    c.scale(u, u); c.lineCap = "round";

    // Sky, sun, moon, stars
    box(0, 0, w, t, night ? BLACK : s.low > 0.35 ? C.pink : C.blue);
    const stars = Math.round(clamp(1 - 2 * s.daylight, 0, 1) * clamp(1.1 - s.cloud / 80, 0, 1) * 60);
    for (let i = 0; i < stars; i++) disc(hash(i) * w, hash(i + 90) * (g - 90), 1.2 + hash(i + 40) * 1.6, WHITE);
    const across = (k, a, b) => (w / 2) * (1 + (phone ? lerp(-0.72, 0.72, k) : lerp(a, b, k))), up = (k) => g - 40 - Math.sin(k * Math.PI) * (g - 100);
    if (now.sun > 0.01) {
      const k = clamp(s.sunK, 0, 1), x = across(k, 0.24, 0.62), y = lerp(-60, up(k), now.sun);
      c.save(); c.translate(x, y); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); poly(C.marigold, [-7, -34], [7, -34], [0, -50]); } c.restore();
      disc(x, y, 30, C.marigold);
    }
    if (now.moon > 0.01) disc(across(clamp(s.moonK, 0, 1), -0.72, -0.12), lerp(-60, up(clamp(s.moonK, 0, 1)), now.moon), 27, WHITE);

    // Hills, then rain, then the clouds it falls from
    c.fillStyle = C.green; c.beginPath(); c.moveTo(0, g); c.lineTo(0, g - 132);
    c.bezierCurveTo(w * 0.2, g - 150, w * 0.26, g - 96, w * 0.45, g - 84); c.bezierCurveTo(w * 0.62, g - 76, w * 0.7, g - 150, w, g - 120); c.lineTo(w, g); c.fill();
    const lean = clamp(s.push / 60, -0.9, 0.9), drops = s.rain ? Math.round(clamp(0.3 + s.rain / 6, 0, 1) * (phone ? 120 : 200)) : 0;
    for (let i = 0; i < drops; i++) {
      const y = (((hash(i) * g + now.far * 420 * (0.75 + 0.25 * hash(i + 7))) % g) + g) % g, x = (((hash(i + 300) * w + lean * y) % w) + w) % w;
      line(WHITE, 2.4, [x, y], [x + lean * 17, y + 17]);
    }
    for (const { spot, y } of clouds) if (y > 0.01) {
      const row = spot % 2, step = w / 5, x = ((spot >> 1) + (row ? 0.72 : 0.34)) * step, k = phone ? 0.62 : 0.86, v = lerp(-50, row ? (phone ? 128 : 92) : 48, y);
      line(WHITE, 1.6, [x - 20 * k, 0], [x - 20 * k, v - 10]); line(WHITE, 1.6, [x + 20 * k, 0], [x + 20 * k, v - 10]);
      disc(x - 34 * k, v, 20 * k, WHITE); disc(x - 4 * k, v - 12 * k, 28 * k, WHITE); disc(x + 32 * k, v - 2 * k, 22 * k, WHITE); box(x - 34 * k, v, 66 * k, 20 * k, WHITE);
    }
    box(0, g, w, t - g, C.paper);

    const at = phone ? [14, 176, 324, 376, 548] : [44, 262, 446, 532, 764];
    { // Café: the menu follows the feels-like temperature
      const x = at[0];
      box(x, g - 116, 146, 116, C.pink); text("Café", x + 73, g - 91, 22, C.ink);
      for (let i = 0; i < 8; i++) box(x - 5 + i * 19.5, g - 82, 19.5, 20, i % 2 ? C.blue : WHITE);
      for (let i = 0; i < 8; i++) disc(x + 4.75 + i * 19.5, g - 62, 9.75, i % 2 ? C.blue : WHITE, 0, Math.PI);
      box(x + 110, g - 48, 28, 48, C.ink); box(x + 8, g - 42, 94, 34, C.ink); text(menu(s.feels), x + 55, g - 17, 19, C.paper);
    }
    { // Town hall: the hour, the wind's direction, and the umbrella question
      const x = at[1], m = x + 65;
      box(x, g - 112, 130, 112, C.marigold); box(m - 31, g - 196, 62, 90, C.marigold); poly(C.green, [m - 40, g - 194], [m + 40, g - 194], [m, g - 236]);
      line(C.marigold, 3, [m, g - 232], [m, g - 254]);
      c.save(); c.translate(m, g - 254); c.scale(Math.abs(now.face) < 0.25 ? 0.25 : now.face, 1);
      poly(C.marigold, [-20, -20], [-9, -7], [4, -10], [9, -24], [16, -25], [14, -21], [22, -17], [15, -15], [12, 0], [2, 7], [-10, 5]); c.restore();
      disc(m, g - 160, 23, WHITE);
      for (const [turn, far, wide] of [[(h % 12) / 12, 12, 5], [h % 1, 18, 3]]) line(BLACK, wide, [m, g - 160], [m + Math.sin(turn * 2 * Math.PI) * far, g - 160 - Math.cos(turn * 2 * Math.PI) * far]);
      text("Town hall", m, g - 82, 20, C.ink);
      for (const [d, out, brolly] of [[32, 1 - now.brolly, 0], [98, now.brolly, 1]]) {
        box(x + d - 21, g - 62, 42, 62, C.ink);
        if (out < 0.02) continue;
        c.save(); c.beginPath(); c.rect(x + d - 21, g - 66, 42, 66); c.clip(); c.translate(x + d, g + (1 - out) * 62);
        poly(brolly ? C.blue : C.pink, [-11, 0], [11, 0], [6, -29], [-6, -29]); disc(0, -34, 7, C.paper);
        if (brolly) { line(C.paper, 2, [8, -18], [8, -44]); disc(2, -42, 17, C.pink, Math.PI, 0); }
        c.restore();
      }
    }
    { // Thermometer, on the app's scale from −50° to 50°
      const x = at[2] + 13, top = g - 168, y = lerp(g - 26, top + 14, (clamp(s.temp, -50, 50) + 50) / 100);
      disc(x, top, 14, WHITE); box(x - 14, top, 28, 168, WHITE);
      for (let i = 0; i <= 10; i++) line(BLACK, 1.6, [x + 6, lerp(g - 26, top + 14, i / 10)], [x + (i % 5 ? 9 : 12), lerp(g - 26, top + 14, i / 10)]);
      line(BLACK, 6, [x - 2, g - 18], [x - 2, y]); disc(x - 2, g - 16, 9, BLACK);
    }
    { // House: smoke for the wind, washing for the next three hours
      const x = at[3], end = at[4];
      box(x + 76, g - 152, 17, 60, WHITE);
      for (let i = 0; i < 11; i++) {
        const k = (((i / 11 + now.far * 0.35) % 1) + 1) % 1;
        disc(x + 84 + dir * k * k * s.wind * 0.18 * (1 - k * 0.15) * 46, g - 163 - k * (1 - blow * 0.8) * 138, (4 + k * 13) * clamp((1 - k) * 5, 0, 1), WHITE);
      }
      box(x, g - 82, 108, 82, C.blue); poly(C.marigold, [x - 11, g - 80], [x + 119, g - 80], [x + 54, g - 138]);
      box(x + 14, g - 62, 32, 30, night ? C.marigold : C.ink); box(x + 66, g - 48, 27, 48, C.ink);
      line(WHITE, 2, [x + 108, g - 74], [end, g - 74]); line(WHITE, 5, [end, g - 78], [end, g - 2]);
      const room = end - x - 118, wash = [[C.pink, 0.16, 1.15], [C.marigold, 0.42, 1.35], [C.blue, 0.68, 1.1], [C.pink, 0.9, 0.7]];
      wash.forEach(([f, k, tall], i) => {
        const on = i === 3 ? 1 : now.dry, a = room * (i === 3 ? 0.055 : 0.105); if (on < 0.03) return;
        c.save(); c.translate(x + 112 + room * k, g - 73); c.rotate(-dir * blow * 1.15); c.scale(on, on);
        const L = 32 * tall;
        if (i === 0) poly(f, [-a * 1.5, 0], [a * 1.5, 0], [a * 1.5, 11], [a, 11], [a, L], [-a, L], [-a, 11], [-a * 1.5, 11]);
        else if (i === 1) box(-a, 0, a * 2, L, f);
        else if (i === 2) poly(f, [-a, 0], [a, 0], [a, L], [a * 0.25, L], [0, 14], [-a * 0.25, L], [-a, L]);
        else poly(f, [-a, 0], [a, 0], [a, L], [a * 3, L], [a * 3, L + 7], [-a, L + 7]);
        c.restore();
      });
    }

    // The street: puddles from the last six hours of rain, and people dressed for the feels-like temperature
    const puddle = clamp(s.soaked / 6, 0, 1), o = outfit(s.feels);
    if (puddle > 0.02) for (const [k, y, r] of [[0.2, 22, 46], [0.62, 56, 58], [0.9, 24, 34]]) { c.fillStyle = C.blue; c.beginPath(); c.ellipse(k * w, g + y, r * puddle, 6.5 * puddle, 0, 0, 7); c.fill(); }
    for (const p of walkers) {
      const span = w + 80, x = ((((p.at * w + p.far * 46) % span) + span) % span) - 40, y = g + 57, step = Math.sin(p.far * 7) * 7, hem = [22, 20, 17, 14, 10][o];
      c.save(); c.translate(x, y); c.scale(p.dir, 1); c.rotate(-dir * p.dir * blow * 0.1);
      line(C.ink, 4.5, [0, -hem], [step + 2, 0]); line(C.ink, 4.5, [0, -hem], [2 - step, 0]);
      poly(C[p.coat], [-9, 4 - hem], [9, 4 - hem], [5, -36], [-5, -36]); disc(0, -41, 6, C.ink);
      if (o >= 3) { box(-6, -37, 12, 5, C.pink); poly(C.pink, [-5, -37], [-17, -34], [-16, -28], [-5, -32]); }
      if (now.up > 0.05) { line(C.ink, 2, [8, -26], [8, -52]); c.save(); c.translate(8, -47); c.scale(now.up, 1); disc(0, 0, 21, C[p.coat === "blue" ? "pink" : "blue"], Math.PI, 0); c.restore(); }
      c.restore();
    }

    // The train: a wagon is an hour, an engine is midnight
    box(0, t - 7, w, 7, C.ink);
    for (let i = Math.max(0, Math.ceil(h - w / 2 / GAP - 1)); i <= Math.min(LAST, h + w / 2 / GAP + 1); i++) {
      const off = i - h, k = clamp(1 - Math.abs(off), 0, 1), body = H.temp[i] < 7.5 ? C.pink : C.green;
      c.save(); c.translate(w / 2 + off * GAP + clamp(off, -1, 1) * 6, t - 7); c.scale(1 + k * 0.1, 1 + k * 0.1);
      if (i % 24 === 0) {
        box(-43, -72, 86, 58, C.ink); box(8, -94, 35, 24, C.ink); box(-34, -90, 15, 20, C.ink); poly(C.ink, [-40, -98], [-13, -98], [-19, -86], [-34, -86]);
        text(i ? "Thu" : "Wed", 0, -36, 22, C.paper);
      } else {
        if (H.chance[i] >= 20 || wet(i)) { box(-35, -98, 70, 28, C.ink); box(-35, -72 - (26 * H.chance[i]) / 100, 70, (26 * H.chance[i]) / 100, C.blue); }
        box(-43, -72, 86, 58, body);
        text(clock(i), 0, -49, 15, C.ink, "center", 600); text(`${Math.round(H.temp[i])}°`, 3, -22, 25, C.ink);
      }
      for (const x of [-26, 26]) { disc(x, -10, 10, C.ink); disc(x, -10, 3.5, C.paper); }
      c.restore();
    }
    poly(C.ink, [w / 2 - 9, t - 128], [w / 2 + 9, t - 128], [w / 2, t - 117]);
    c.setTransform(1, 0, 0, 1, 0, 0);
  });

  const report = () => {
    const a = sample(told), b = sample(want), day = want < 24 ? "Wednesday" : "Thursday", news = [];
    if (!a.rain && b.rain) news.push("Rain has started and the umbrellas are up.");
    if (a.rain && !b.rain) news.push("The rain has stopped.");
    if (!a.umbrella && b.umbrella) news.push("The figure with the umbrella has come out of the town hall, because rain is likely within four hours.");
    if (a.umbrella && !b.umbrella) news.push("The umbrella figure has gone back in.");
    if (a.dries !== b.dries) news.push(b.dries ? "The washing is out." : "The washing has been taken in, except one sock.");
    if (menu(a.feels) !== menu(b.feels)) news.push(`The café has switched to ${menu(b.feels).toLowerCase()}.`);
    if (a.daylight < 0.5 !== b.daylight < 0.5) news.push(b.daylight < 0.5 ? "It is dark." : "It is light.");
    const same = told === want ? "Dry for now, the washing is out, and the café is serving soup." : "Only the train, the smoke and the walkers have moved.";
    said.textContent = `${clock(want)[0].toUpperCase() + clock(want).slice(1)}, ${day}. ${news.slice(0, 3).join(" ") || same}`;
    lead.textContent = `${Math.round(b.temp)}°. ${headline(b)}`;
    slide.value = want; slide.setAttribute("aria-valuetext", `${clock(want)}, ${day}`); told = want;
  };
  let held = null;
  const run = loop(el, (dt) => {
    const far = want - h, was = h;
    if (!held) h = still.matches || Math.abs(far) < 0.002 ? want : h + Math.sign(far) * Math.min(Math.abs(far), Math.max(Math.abs(far) * 7, 0.7) * dt);
    const rest = settle(still.matches ? null : dt, held ? 0 : h - was, sample(h));
    redraw();
    return held || h !== want || rest > 0.01;
  });
  const goTo = (v) => { want = clamp(v, 0, LAST); if (want !== told) report(); run.start(); };
  slide.addEventListener("input", () => goTo(+slide.value));
  el.addEventListener("pointerdown", (e) => { held = { x: e.clientX, from: e.clientX }; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    if (!held) return;
    const was = h; h = clamp(h - (e.clientX - held.x) / (GAP * unit), 0, LAST); held.x = e.clientX;
    settle(0, h - was, sample(h)); goTo(Math.round(h));
  });
  const drop = (e) => {
    if (!held) return;
    const tap = Math.abs(e.clientX - held.from) < 6 && e.type === "pointerup", box = el.getBoundingClientRect(); held = null;
    goTo(Math.round(h + (tap && e.clientY > box.bottom - 110 * unit ? (e.clientX - box.left - box.width / 2) / (GAP * unit) : 0)));
  };
  el.addEventListener("pointerup", drop); el.addEventListener("pointercancel", drop);
  el.style.cursor = "grab";
  settle(null, 0, sample(h)); report();
}

// --- Eight quarter hours, one sentence. nextTwoHours is src/words.js, before and after commit 43dcb70 ---
{
  const root = $("#easing"), bars = $("[data-bars]", root), FOOLED = [0.3, 0.2, 0, 0, 0, 0.2, 1, 0.8], TOP = 2;
  let mm = [...FOOLED];
  const exact = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")}`; };
  function nextTwoHours(soon, startHour, fixed) {
    const rain = soon.map((p) => p >= 0.1), at = (q) => exact(startHour + q / 4) + " pm";
    if (!rain.some(Boolean)) return "(Nothing. A dry two hours needs no sentence.)";
    if (!rain[0]) return `Starting around ${at(rain.indexOf(true))}.`;
    const stop = rain.indexOf(false), back = rain.indexOf(true, stop);
    if (stop > 0) return fixed && back > 0 ? `Easing off around ${at(stop)}, back around ${at(back)}.` : `Easing off around ${at(stop)}.`;
    const half = (a) => a.reduce((s, v) => s + v, 0), a = half(soon.slice(0, 4)), b = half(soon.slice(4));
    return b > a * 1.4 ? "Getting heavier over the next two hours." : b < a * 0.6 ? "Getting lighter over the next two hours." : "No sign of stopping in the next two hours.";
  }
  bars.style.cssText = "display:grid;grid-template-columns:repeat(8,minmax(0,1fr));touch-action:pan-y;cursor:pointer;user-select:none;-webkit-user-select:none";
  bars.innerHTML = mm.map((_, i) => `<div role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="${TOP}" aria-label="Rain from ${exact(13 + i / 4)} pm" style="text-align:center;font-weight:650">
    <div style="height:clamp(190px,24vw,280px);background:var(--paper);display:flex;flex-direction:column;justify-content:flex-end"><span></span><i style="display:block;background:var(--${i % 2 ? "green" : "blue"})"></i></div>
    <span style="display:block;padding-top:.5rem;font-size:15px">${exact(13 + i / 4)}</span></div>`).join("");
  const cols = [...bars.children];
  const show = () => {
    cols.forEach((col, i) => {
      $("i", col).style.height = `${(mm[i] / TOP) * 86}%`; $("span", col).textContent = mm[i] ? mm[i].toFixed(1) : "dry";
      col.setAttribute("aria-valuenow", mm[i]); col.setAttribute("aria-valuetext", mm[i] ? `${mm[i].toFixed(1)} mm` : "dry");
    });
    $("[data-old]", root).textContent = nextTwoHours(mm, 13, false); $("[data-new]", root).textContent = nextTwoHours(mm, 13, true);
  };
  const set = (i, v) => { mm[i] = Math.round(clamp(v, 0, TOP) * 10) / 10; show(); };
  const point = (e) => {
    const r = bars.getBoundingClientRect(), i = clamp(Math.floor(((e.clientX - r.left) / r.width) * 8), 0, 7), b = cols[i].firstElementChild.getBoundingClientRect();
    set(i, ((b.bottom - e.clientY) / b.height / 0.86) * TOP);
  };
  let down = false;
  bars.addEventListener("pointerdown", (e) => { down = true; bars.setPointerCapture(e.pointerId); if (e.pointerType === "mouse") point(e); });
  bars.addEventListener("pointermove", (e) => { if (down) point(e); });
  bars.addEventListener("pointerup", (e) => { if (down) point(e); down = false; });
  bars.addEventListener("pointercancel", () => { down = false; });
  bars.addEventListener("keydown", (e) => {
    const i = cols.indexOf(e.target), d = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1, PageUp: 0.5, PageDown: -0.5, Home: -TOP, End: TOP }[e.key];
    if (d) { e.preventDefault(); set(i, mm[i] + d); }
  });
  $("[data-reset]", root).addEventListener("click", () => { mm = [...FOOLED]; show(); });
  show();
}
