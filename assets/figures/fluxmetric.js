import { $ } from "../kit.js";

// --- The number check, ported from FluxMetric's guard. The order of the passes is the point. ---
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const NOT_FIGURES = [
  /\b\d{4}-\d{2}-\d{2}\b/g, /\b\d{1,2}:\d{2}\b/g,
  new RegExp(`\\b${MONTH}\\s+\\d{1,2}(?!\\d)(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?`, "gi"),
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:\\s+\\d{4})?`, "gi"),
  /\b\d+(?:st|nd|rd|th)\b/gi, /\b(?:19|20)\d{2}\b/g, /^\s*\d+[.)]\s/gm,
];
const NUM = "(\\d{1,3}(?:,\\d{3})+|\\d+)(\\.\\d+)?", MULT = "(\\s?(?:k|m|million|thousand|hundred)\\b)?";
const MONEY_SYMBOL = new RegExp(`(-\\s?)?(?:CA\\$|US\\$|C\\$|\\$)\\s?(-)?${NUM}${MULT}`, "gi");
const MONEY_CODE = new RegExp(`(-\\s?)?${NUM}${MULT}\\s?(?:CAD|USD)\\b`, "g");
const PERCENT = /(-)?(\d+(?:\.\d+)?)\s?(?:%|percent\b)/gi;
const ANY_NUMBER = new RegExp(`(-)?\\b${NUM}${MULT}(\\s?(?:dollars?|bucks)\\b)?`, "gi");
const TIMES = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, hundred: 100 };
const times = (m) => (m ? TIMES[m.trim().toLowerCase()] ?? 1 : 1);
const number = (int, frac) => Number(int.replace(/,/g, "") + (frac || ""));
const spaces = (m) => " ".repeat(m.length);

function extractFigures(text) {
  let s = text.replace(/\]\([^)]*\)/g, spaces);
  const out = [];
  const take = (re, make) => {
    for (const m of [...s.matchAll(re)]) {
      out.push({ ...make(m), raw: text.slice(m.index, m.index + m[0].length).trim(), index: m.index });
      s = s.slice(0, m.index) + spaces(m[0]) + s.slice(m.index + m[0].length);
    }
  };
  take(MONEY_SYMBOL, (m) => ({ kind: "money", value: number(m[3], m[4]) * times(m[5]), mult: times(m[5]) }));
  for (const re of NOT_FIGURES) s = s.replace(re, spaces);
  take(MONEY_CODE, (m) => ({ kind: "money", value: number(m[2], m[3]) * times(m[4]), mult: times(m[4]) }));
  take(PERCENT, (m) => ({ kind: "percent", value: Number(m[2]) }));
  take(ANY_NUMBER, (m) => ({ kind: m[5] || m[3] || m[2].includes(",") || times(m[4]) > 1 ? "money" : "count", value: number(m[2], m[3]) * times(m[4]), mult: times(m[4]) }));
  return out.sort((a, b) => a.index - b.index);
}
const backs = (f, x) => {
  const off = Math.abs(Math.abs(x) - f.value);
  return f.kind === "money" ? off <= (f.mult > 1 ? f.mult * 0.05 : 0.0101) : f.kind === "percent" ? off <= 0.1001 : off === 0;
};

// --- What the real tool returned for two questions, on the project's test data ---
const DINING = { ask: "How much did I spend on dining this month?", wide: 2, facts: [
  [[167.2], "Dining, this month"], [[95], "Dining, same days of October"], [[72.2], "Change"], [[76], "Percent change"]] };
const ALL = { ask: "What did I spend by category this month?", wide: 3, facts: [
  [[1650, 1], "Rent"], [[339.85, 3], "Groceries"], [[167.2, 4], "Dining"], [[89, 1], "Shopping"], [[71.05, 2], "Transport"],
  [[17, 3], "Coffee"], [[15.99, 1], "Subscriptions"], [[2330.09], "Total"], [[420], "Paid from goals"]] };
const TRIES = [
  ["Quote it properly", DINING, "You spent $167.20 on dining this month. That is $72.20 more than by the same day in October, up 76%."],
  ["Round it", DINING, "You spent about $170 on dining this month."],
  ["Divide it into weeks", DINING, "You spent $167.20 on dining this month, about $42 a week."],
  ["Use the wrong label", ALL, "You spent $339.85 on dining this month.", "The number is real, but it belongs to groceries. The check cannot tell."],
  ["Spell it out", DINING, "You spent two hundred dollars on dining this month.", "The amount is wrong. The check looks for digits and found none."],
];
{
  const root = $("#check"), reply = $("[data-reply]", root), tries = $("[data-tries]", root), said = $("[data-said]", root);
  const inks = ["pink", "marigold", "green"];
  let at = 2;
  const draw = () => {
    const [, set, text, note] = TRIES[at], found = extractFigures(reply.value), hit = new Set();
    const tile = (i) => inks[(Math.floor(i / set.wide) + (i % set.wide)) % 3];
    const rows = found.map((f) => {
      const by = set.facts.flatMap(([v], i) => (v.some((x) => backs(f, x)) ? [i] : []));
      by.forEach((i) => hit.add(i));
      return { f, by };
    });
    const bad = rows.filter((r) => !r.by.length).map((r) => r.f.raw), list = $("[data-found]", root);
    $("[data-ask]", root).textContent = set.ask;
    $("[data-lead]", root).textContent = bad.length ? "Held back" : "Passes";
    const now = bad.length ? `${bad.join(" and ")} ${bad.length > 1 ? "are" : "is"} not on the list.`
      : reply.value === text && note ? note
      : found.length ? "Every figure is on the list." : "There are no figures in it to check.";
    if (said.textContent !== now) said.textContent = now;
    list.replaceChildren(...rows.map(({ f, by }) => {
      const li = document.createElement("li"), b = document.createElement("b");
      b.textContent = f.raw;
      li.append(b, " " + (by.length ? by.map((i) => set.facts[i][1]).join(" or ") : "Not on the list"));
      li.style.cssText = `padding:.55em .8em .45em;margin:0 0 6px;background:var(--${by.length ? tile(by[0]) : "ink"});color:var(--${by.length ? "ink" : "paper"})`;
      return li;
    }));
    const facts = $("[data-facts]", root);
    facts.style.gridTemplateColumns = `repeat(${set.wide}, minmax(0, 1fr))`;
    facts.innerHTML = set.facts.map(([v, label], i) => `<li style="margin:0;padding:.8em .7em .7em;min-height:7.4em;background:var(--${tile(i)})">
      <b style="display:block;font-size:${set.wide > 2 ? "clamp(1.25rem,2.3vw,1.9rem)" : "clamp(1.9rem,4vw,3.2rem)"};line-height:1;letter-spacing:-.02em">${v[0]}</b>${label}${v[1] ? `<br>${v[1]} purchase${v[1] > 1 ? "s" : ""}` : ""}${hit.has(i) ? `<br><b>Quoted</b>` : ""}</li>`).join("");
    [...tries.children].forEach((b, i) => b.setAttribute("aria-pressed", i === at && reply.value === text));
  };
  TRIES.forEach(([name], i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = name;
    b.addEventListener("click", () => { at = i; reply.value = TRIES[i][2]; draw(); });
    tries.append(b);
  });
  reply.addEventListener("input", draw);
  reply.value = TRIES[at][2];
  draw();
}

// --- New Year's Eve: two purchases, two versions of "is it in this month?", and day keys ---
{
  const CITY = ["Honolulu", "Anchorage", "Vancouver", "Edmonton", "Winnipeg", "Toronto", "Halifax", "São Paulo", "", "the Azores", "London", "Paris",
    "Cairo", "Nairobi", "Dubai", "Karachi", "Dhaka", "Bangkok", "Singapore", "Tokyo", "Brisbane", "Nouméa", "Tarawa"];
  const root = $("#eve"), svg = $("[data-rows]", root), slide = $("[data-slide]", root), said = $("[data-said]", root);
  // Hours on the phone's own clock, from 00:00 on 31 December. 24 is the start of January.
  const FROM = -6, TO = 48, BOUGHT = 17 + 32 / 60;
  const month = (h, end) => (h <= end ? "December" : h >= 24 ? "January" : "no month");
  const draw = () => {
    const W = svg.clientWidth || 700, small = W < 560, tall = small ? 78 : 88, gap = 40, foot = 26, off = +slide.value, rent = 24 + off;
    const x = (h) => ((h - FROM) / (TO - FROM)) * W, size = small ? 16 : 19;
    const text = (px, y, s, ink = "ink", anchor = "start", weight = 600) => `<text x="${px}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="var(--${ink})">${s}</text>`;
    const area = (a, b, y, c) => `<rect x="${x(a)}" y="${y}" width="${x(b) - x(a)}" height="${tall}" fill="var(--${c})"/>`;
    const pin = (h, y, name, dark) => {
      const right = h >= 24 || h <= 16, c = dark ? "paper" : "ink";
      return `<rect x="${x(h)}" y="${y}" width="7" height="${tall / 2 - 10}" fill="var(--${c})"/>` + text(x(h) + (right ? 14 : -7), y + tall / 4 + 1, name, c, right ? "start" : "end", 700);
    };
    const row = (r, title, end, rentAt) => {
      const y = r * (tall + gap) + gap, low = y + tall * 0.75 + 5, hole = (h) => month(h, end) === "no month";
      return text(0, y - 11, title, "ink", "start", 700) + area(FROM, end, y, "marigold") + (end ? "" : area(end, 24, y, "ink")) + area(24, TO, y, "blue") +
        text(8, low, !end && small ? "Dec" : "December") + text(W - 8, y + tall / 4 + 7, "January", "ink", "end") + (end ? "" : text(x(end) + 8, low, "No month", "paper")) +
        pin(BOUGHT, y + 6, "Groceries", hole(BOUGHT)) + pin(rentAt, y + tall / 2 + 4, "Rent", hole(rentAt));
    };
    const H = 3 * (tall + gap) + foot;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.style.height = H + "px";
    svg.innerHTML = row(0, "Before the patch", 0, rent) + row(1, "After the patch", 24 - 1e-6, rent) + row(2, "As day keys", 24 - 1e-6, 24) +
      text(x(0), H - 4, "31 Dec, 00:00", "ink", small ? "start" : "middle") + text(x(24), H - 4, "1 Jan, 00:00", "ink", small ? "start" : "middle");
    const zone = off ? `UTC${off < 0 ? "−" : "+"}${Math.abs(off)}` : "UTC", city = CITY[off + 10];
    $("[data-zone]", root).textContent = city ? `${city}, ${zone}` : zone;
    slide.setAttribute("aria-valuetext", $("[data-zone]", root).textContent);
    const was = month(rent, 0), is = month(rent, 24 - 1e-6);
    said.textContent = `The rent, saved as 2026-01-01, is read as ${String((rent + 24) % 24).padStart(2, "0")}:00 on ${rent < 24 ? "31 December" : "1 January"}. ` +
      (was === is ? `The patch changes nothing for it: ${is} either way. ` : `Before the patch it counted in ${was}, after it in ${is}. `) + `The groceries went from no month to December.`;
  };
  slide.addEventListener("input", draw);
  let w = 0;
  new ResizeObserver(() => { if (svg.clientWidth !== w) { w = svg.clientWidth; draw(); } }).observe(svg);
  draw();
}
