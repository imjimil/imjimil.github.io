import { $, canvas, ink } from "../kit.js";

// --- Invented market. Closes on these days are fixed; the weekdays between are filled in below. ---
const ANCHORS = [ // day, MAPL in CAD, ACME in USD, one US dollar in CAD
  ["2026-01-05", 150, 11.5, 1.37], ["2026-01-12", 154, 12, 1.38], ["2026-02-02", 162, 13.1, 1.365], ["2026-03-02", 171, 12.4, 1.372],
  ["2026-03-13", 168, 14.2, 1.391], ["2026-03-16", 170, 15, 1.388], ["2026-06-30", 188, 16.1, 1.362], ["2026-07-01", null, 16.4, 1.364],
  ["2026-07-02", 186, 16.25, 1.36], ["2026-07-03", 189, null, 1.361], ["2026-07-06", 191, 16.8, 1.358]];
const FIRST = ANCHORS[0][0], LAST = ANCHORS.at(-1)[0], DAY = 864e5;
const at = (d) => Date.parse(d + "T00:00Z"), iso = (t) => new Date(t).toISOString().slice(0, 10); // days only, so UTC is safe here
let seed = 5;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
const closes = (k, wild) => {
  const pts = ANCHORS.filter((a) => a[k] !== null).map((a) => [at(a[0]), a[k]]), out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [t0, v0] = pts[i - 1], [t1, v1] = pts[i], days = [];
    for (let t = t0 + DAY; t < t1; t += DAY) if (new Date(t).getUTCDay() % 6 && !ANCHORS.some((a) => a[k] === null && at(a[0]) === t)) days.push(t);
    let walk = 0;
    const steps = [...days, t1].map(() => (walk += rand() * wild));
    days.forEach((t, j) => { const f = (j + 1) / steps.length; out.push([t, (v0 + (v1 - v0) * f) * (1 + steps[j] - walk * f)]); });
    out.push(pts[i]);
  }
  return out;
};
const PRICES = { MAPL: closes(1, 0.03), ACME: closes(2, 0.05) }, FX = closes(3, 0.005);
const valueAt = (pts, t) => pts.findLast((p) => p[0] <= t)?.[1];
const rate = (sym, t) => (sym === "MAPL" ? 1 : valueAt(FX, t));

// --- The replay, ported from lib/calc/ledger.ts and series.ts ---
const TRADES = [ // in the order they were typed
  [1, "2026-01-05", "buy", "MAPL", 10, 150, 4.95], [2, "2026-01-12", "buy", "ACME", 40, 12, 4.95], [3, "2026-02-02", "buy", "MAPL", 5, 162, 0],
  [4, "2026-03-02", "sell", "MAPL", 6, 171, 4.95], [5, "2026-03-14", "dividend", "ACME", 40, 0.25, 0], [6, "2026-03-16", "sell", "ACME", 50, 15, 4.95],
  [7, "2026-03-16", "buy", "ACME", 20, 14.5, 0], [8, "2026-06-30", "dividend", "MAPL", 9, 0.6, 0],
].map(([id, date, type, sym, qty, price, fees]) => ({ id, date, type, sym, qty, price, fees }));
const RANK = { buy: 0, dividend: 1, sell: 2 };
const sorted = (log) => log.map((t, i) => ({ t, i })).sort((a, b) => at(a.t.date) - at(b.t.date) || RANK[a.t.type] - RANK[b.t.type] || a.i - b.i).map((x) => x.t);
function apply(pos, t) {
  const fx = rate(t.sym, at(t.date));
  if (t.type === "buy") { pos.qty += t.qty; pos.cost += (t.qty * t.price + t.fees) * fx; }
  else if (t.type === "dividend") pos.dividends += t.qty * t.price * fx;
  else {
    const q = Math.min(t.qty, pos.qty);
    if (q <= 1e-9) return;
    const avg = pos.cost / pos.qty;
    pos.realized += (q * t.price - t.fees) * fx - q * avg;
    pos.cost -= q * avg; pos.qty -= q;
    if (pos.qty <= 1e-9) pos.qty = pos.cost = 0;
  }
}
/** The first sale left short of shares, or undefined. The app runs this before it saves. */
function short(log, sym) {
  let qty = 0;
  for (const t of sorted(log.filter((x) => x.sym === sym))) {
    if (t.type === "buy") qty += t.qty;
    else if (t.type === "sell") { if (t.qty > qty + 1e-9) return t; qty -= t.qty; }
  }
}
const DAYS = [...new Set([...PRICES.MAPL, ...PRICES.ACME].map((p) => p[0]))].sort((a, b) => a - b);
function replay(log) {
  const queue = sorted(log), pos = {}, series = [];
  for (const sym of ["MAPL", "ACME"]) pos[sym] = { qty: 0, cost: 0, realized: 0, dividends: 0, value: 0 };
  for (const t of DAYS) {
    while (queue.length && at(queue[0].date) <= t) { const next = queue.shift(); apply(pos[next.sym], next); }
    for (const sym in pos) pos[sym].value = pos[sym].qty * valueAt(PRICES[sym], t) * rate(sym, t);
    series.push([pos.MAPL.value, pos.ACME.value, pos.MAPL.cost + pos.ACME.cost]);
  }
  return { pos, series };
}
const money = (v, sign = "") => (v < -0.004 ? "−" : "") + sign + Math.abs(v).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (d) => new Date(at(d)).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

{
  const root = $("#log"), rows = $("[data-rows]", root), said = $("[data-said]", root);
  const first = replay(TRADES), both = (r, k) => r.pos.MAPL[k] + r.pos.ACME[k];
  let log, now;
  const redraw = canvas($("[data-chart]", root), (w) => (w < 450 ? 0.68 : 0.62), (c, w, h) => {
    const B = 26, T = 10, top = Math.max(2500, ...now.series.map((s) => Math.max(s[0] + s[1], s[2]))) * 1.04;
    const x = (i) => (i / (DAYS.length - 1)) * w, y = (v) => h - B - (v / top) * (h - B - T);
    const area = (lo, hi, colour) => {
      c.fillStyle = ink(colour); c.beginPath();
      now.series.forEach((s, i) => c.lineTo(x(i), y(hi(s))));
      for (let i = DAYS.length - 1; i >= 0; i--) c.lineTo(x(i), y(lo(now.series[i])));
      c.fill();
    };
    area(() => 0, (s) => s[0], "pink");
    area((s) => s[0], (s) => s[0] + s[1], "marigold");
    c.strokeStyle = c.fillStyle = ink("ink"); c.lineWidth = 4; c.lineJoin = "round"; c.beginPath();
    now.series.forEach((s, i) => c.lineTo(x(i), y(s[2]))); c.stroke();
    // Labels sit on the thing, and go when there is no room for them.
    const end = DAYS.length - 1, last = now.series[end], put = (name, lo, hi) => { if (y(lo) - y(hi) > 22) c.fillText(name, w - 10, (y(lo) + y(hi)) / 2 + 6); };
    c.font = "750 19px Anek"; c.textAlign = "right";
    const cost = last[2] > 60 && last[2] < last[0] - 60;
    put("MAPL", 0, cost ? last[2] : last[0]); put("ACME", last[0], last[0] + last[1]);
    const mark = Math.round(end * 0.62), peak = now.series[mark];
    c.textAlign = "center"; c.font = "650 16px Anek";
    if (peak[2] > 60) c.fillText("what they cost", x(mark), y(peak[2]) + 22);
    c.font = "600 15px Anek"; c.textAlign = "left";
    DAYS.forEach((t, i) => { const d = new Date(t); if (i && d.getUTCMonth() !== new Date(DAYS[i - 1]).getUTCMonth() && i < end - 5) c.fillText(d.toLocaleDateString("en-CA", { month: "short", timeZone: "UTC" }).replace(".", ""), x(i), h - 5); });
    c.fillText("5 Jan", 0, h - 5);
  });
  const table = () => {
    const qty = (v) => String(+v.toFixed(4));
    $("[data-sum]", root).innerHTML = [["Shares", "qty"], ["Cost", "cost"], ["Value", "value"], ["Realized", "realized"], ["Dividends", "dividends"]].map(([name, k]) => {
      const f = k === "qty" ? qty : money;
      return `<tr><th scope="row">${name}</th><td class="n">${f(now.pos.MAPL[k])}</td><td class="n">${f(now.pos.ACME[k])}</td><td class="n all">${k === "qty" ? "" : f(both(now, k))}</td><td class="n">${k === "qty" ? "" : f(both(first, k))}</td></tr>`;
    }).join("");
  };
  const list = () => {
    rows.innerHTML = log.map((t) => `<li data-id="${t.id}"><span><b>${t.id}. ${t.type[0].toUpperCase() + t.type.slice(1)}</b><small style="font-size:1rem">${t.type === "dividend" ? "on " : ""}${t.qty} ${t.sym}</small></span>
      <input type="date" value="${t.date}" min="${FIRST}" max="${LAST}" required aria-label="Date of trade ${t.id}"><input type="number" value="${t.price}" min="0" step="any" inputmode="decimal" required aria-label="Price of trade ${t.id}, in ${t.sym === "MAPL" ? "Canadian" : "US"} dollars"><button type="button" aria-label="Delete trade ${t.id}">✕</button></li>`).join("");
    $("[data-fix]", root).disabled = !log.some((t) => t.id === 1 && t.price !== 130);
    $("[data-lose]", root).disabled = !log.some((t) => t.id === 3);
  };
  /** Replays the new log and says which totals moved. */
  const change = (next, what) => {
    const old = now;
    log = next; now = replay(log);
    const moved = [["cost", "Cost"], ["value", "Value"], ["realized", "Realized gain"], ["dividends", "Dividends"]].filter(([k]) => Math.abs(both(now, k) - both(old, k)) > 0.004)
      .map(([k, name]) => `${name} went from ${money(both(old, k), "$")} to ${money(both(now, k), "$")}.`);
    const lack = ["MAPL", "ACME"].map((s) => short(log, s)).find(Boolean);
    said.textContent = `${what} ${moved.join(" ") || "Today’s totals did not move."}${lack ? ` Trade ${lack.id} now asks for more shares than there are, so it sells what it finds.` : ""}`;
    table(); redraw();
  };
  const edit = (id, field, value, box) => {
    const old = log.find((t) => t.id === id), next = log.map((t) => (t.id === id ? { ...t, [field]: value } : t));
    const was = short(log, old.sym), lack = short(next, old.sym);
    if (lack && !was) {
      if (box) box.value = old[field];
      said.textContent = `Refused. Moving trade ${id} to ${day(value)} leaves too few ${old.sym} shares for the sale on ${day(lack.date)}.`;
      return;
    }
    change(next, field === "date" ? `Trade ${id} moved to ${day(value)}.` : `Trade ${id} is now at $${value}.`);
    $("[data-fix]", root).disabled = !log.some((t) => t.id === 1 && t.price !== 130);
  };
  const drop = (id) => { change(log.filter((t) => t.id !== id), `Trade ${id} deleted.`); list(); };
  const reset = () => {
    log = TRADES; now = first; list(); table(); redraw();
    said.textContent = `Eight trades, replayed. ${money(both(now, "value"), "$")} today, for shares that cost ${money(both(now, "cost"), "$")}, with ${money(both(now, "realized"), "$")} already gained on sales.`;
  };
  rows.addEventListener("change", (e) => {
    const box = e.target, id = +box.closest("li").dataset.id, field = box.type === "date" ? "date" : "price", old = log.find((t) => t.id === id);
    if (!box.checkValidity()) { box.value = old[field]; said.textContent = field === "date" ? `The prices here run from ${day(FIRST)} to ${day(LAST)}.` : "A price is a number, zero or more."; return; }
    edit(id, field, field === "date" ? box.value : +box.value, box);
  });
  rows.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const li = b.closest("li"), i = [...rows.children].indexOf(li);
    drop(+li.dataset.id);
    (rows.children[Math.min(i, log.length - 1)]?.querySelector("button") ?? $("[data-reset]", root)).focus();
  });
  $("[data-fix]", root).addEventListener("click", () => { edit(1, "price", 130); list(); });
  $("[data-lose]", root).addEventListener("click", () => drop(3));
  $("[data-reset]", root).addEventListener("click", reset);
  reset();
}

// --- The dip: five closes, 9 MAPL and 10 ACME held throughout ---
{
  const root = $("#dip"), week = ANCHORS.slice(6), buttons = root.querySelectorAll("[data-carry]");
  let carry = false;
  const values = () => week.map(([d, m, a, fx]) => [9 * (m ?? (carry ? valueAt(PRICES.MAPL, at(d)) : 0)), 10 * (a ?? (carry ? valueAt(PRICES.ACME, at(d)) : 0)) * fx]);
  const redraw = canvas($("[data-bars]", root), (w) => (w < 560 ? 0.95 : 0.4), (c, w, h) => {
    const B = 48, T = 30, y = (v) => h - B - (v / 1960) * (h - B - T), wide = w / 5;
    values().forEach(([m, a], i) => {
      const x = Math.round(i * wide), x1 = Math.round((i + 1) * wide), mid = (x + x1) / 2;
      c.fillStyle = ink("pink"); c.fillRect(x, y(m), x1 - x, y(0) - y(m));
      c.fillStyle = ink("marigold"); c.fillRect(x, y(m + a), x1 - x, y(m) - y(m + a));
      c.fillStyle = ink("ink"); c.textAlign = "center";
      c.font = `750 ${w < 560 ? 18 : 24}px Anek`; c.fillText("$" + Math.round(m + a).toLocaleString("en-CA"), mid, y(m + a) - 9);
      c.font = "600 15px Anek"; c.fillText(day(week[i][0]).slice(0, 5).trim(), mid, h - B + 20);
      const shut = { 1: "Toronto", 3: "New York" }[i];
      if (shut) c.fillText(w < 560 ? "closed" : shut + " closed", mid, h - B + 39);
    });
    c.textAlign = "left"; c.font = "750 19px Anek"; c.fillText("MAPL", 10, y(700)); c.fillText("ACME", 10, y(9 * 188 + 105) + 6);
  });
  const set = (on) => {
    carry = on;
    for (const b of buttons) b.setAttribute("aria-pressed", String(!!b.dataset.carry === on));
    const v = values().map((p) => "$" + Math.round(p[0] + p[1]).toLocaleString("en-CA"));
    $("[data-said]", root).textContent = on
      ? `Maple Foundry keeps its 30 June price through 1 July, and the total stays at ${v[1]}. ACME does the same on 3 July.`
      : `On 1 July Maple Foundry has no price, so its nine shares count for nothing and the total falls to ${v[1]}. On 3 July ACME goes missing.`;
    redraw();
  };
  for (const b of buttons) b.addEventListener("click", () => set(!!b.dataset.carry));
  set(false);
}
