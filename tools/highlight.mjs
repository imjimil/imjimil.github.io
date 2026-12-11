// Colours every <pre><code class="language-x"> in the engineering notes ahead of time, so pages ship no highlighter.
// Tokens become short classes (k keyword, s string, c comment, n constant, f function, p parameter) styled in
// assets/site.css for light and dark. Safe to rerun: each block is reduced back to plain text first.
// Usage: cd tools && npm install && npm run highlight
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHighlighter, createCssVariablesTheme } from "shiki";

const root = new URL("../work/", import.meta.url);
const theme = createCssVariablesTheme({ name: "vars", variablePrefix: "--t-" });
const LANGS = ["js", "ts", "swift", "rust", "cpp", "json", "sh"];
const CLASS = { keyword: "k", string: "s", "string-expression": "s", comment: "c", constant: "n", function: "f", parameter: "p" };
const hl = await createHighlighter({ themes: [theme], langs: LANGS });

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unesc = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const plain = (html) => unesc(html.replace(/<[^>]+>/g, ""));

function colour(text, lang) {
  const { tokens } = hl.codeToTokens(text, { lang, theme: "vars" });
  return tokens.map((line) => line.map(({ content, color = "" }) => {
    const kind = CLASS[color.match(/--t-token-([a-z-]+)/)?.[1]];
    return kind ? `<span class="${kind}">${esc(content)}</span>` : esc(content);
  }).join("")).join("\n");
}

let blocks = 0;
for (const dir of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  const file = new URL(`${dir.name}/index.html`, root);
  let html;
  try { html = readFileSync(file, "utf8"); } catch { continue; }
  const out = html.replace(/(<code class="language-([a-z]+)"[^>]*>)([\s\S]*?)(<\/code>)/g, (_, open, lang, body, close) => {
    if (!LANGS.includes(lang)) throw new Error(`${dir.name}: no grammar loaded for ${lang}`);
    blocks++;
    return open + colour(plain(body), lang) + close;
  });
  if (out !== html) writeFileSync(file, out);
}
console.log(`coloured ${blocks} blocks`);
