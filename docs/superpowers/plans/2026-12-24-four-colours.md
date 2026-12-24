# Four colours: implementation plan

Spec: `docs/superpowers/specs/2026-12-24-four-colours-design.md`. Branch `redesign`, worktree `.claude/worktrees/redesign`.

## Rules that hold for every task

- Never touch `folio/`, `opal/`, `fluxmetric/`, `marquee/`. `git diff main --stat` on those four must be empty at the end.
- No third-party requests, framework, cookies or analytics.
- Four colours, ink, paper. No borders, box-shadows or gradients in any stylesheet.
- Every number has a source in a study file or a command that was run. Private repos: technique only.
- Every page is checked at 390, 820, 1180 and 1440 wide, light and dark, with reduced motion and with JavaScript off.

## Files

| Path | Responsibility |
|---|---|
| `assets/geo.js` | Pure mathematics: terrain, power diagram, adjacency, colouring, lettering |
| `assets/atlas.js` | Data: territories, layouts, preferred colours, what each border shares |
| `assets/map.js` | The map on screen: drag, keyboard, arrival, growing into a page |
| `assets/four.css` | Tokens, type, map, home sections, articles, figures, code |
| `assets/edges.css` | Generated wandering edges (`clip-path` polygons) |
| `assets/kit.js` | What live figures share: crisp canvas, theme colours, pause off screen, reduced motion |
| `assets/figures/<slug>.js` | One module per article that has live figures |
| `src/notes/<slug>.html` | Article sources: a JSON header and the body |
| `tools/build.mjs` | Sources to `work/<slug>/index.html`, `edges.css`, `sitemap.xml` |
| `index.html`, `404.html` | Written by hand |
| `tests/` | `geo.test.js`, `lib.test.js` (kept for ported logic), `site.test.js` |

## Tasks

- [x] 1. **Study.** Ten agents read the code and history of every project, and the reference sites and blogs.
- [x] 2. **Engine.** `geo.js` with tests: areas settle within 1%, territories cover the frame, borders are mutual,
  1,000 random maps solved with four colours, K5 refused.
- [x] 3. **Map.** Labels fitted to territories, drag, long-press on touch, arrow keys, FirstFit arrival then hindsight,
  growth into the page, session memory of colours, static list without JavaScript.
- [ ] 4. **Atlas.** Preferred colour per project; one true sentence per border that occurs in either layout.
  Test: every border at 390, 820, 1180, 1440 and 1920 has a sentence.
- [ ] 5. **Article system.** Build script, header in the project's colour, Literata reading column, side notes, figures and
  code as full-width territories, neighbours at the end. Code is set in one colour with bold keywords and italic
  comments, because a fifth colour is not allowed.
- [ ] 6. **Exemplar.** Graph colouring, written first. It carries the correction the study found: FirstFit beats CBIP only on
  sparse graphs. Live density slider over measured data; live adversary.
- [ ] 7. **Articles.** Each drafted by the agent that read the code, against the exemplar and the style sheet, then edited:
  | Article | The one idea | Live figure |
  |---|---|---|
  | Folio | Bend a photograph, never the web view | Drag a corner; see the curl from above and in section |
  | Opal | Compare positions, never scores | Weights and k against a live nDCG score |
  | FluxMetric | The model words the answer; code checks every figure | Try to get a number past the check |
  | Marquee | From the study | From the study |
  | Filefolk | From the study, as work in progress | From the study |
  | Raintrain | A forecast becomes a scene | Weather to objects |
  | Many Hands | Twelve scenes, one contract | A soft digit |
  | TransDrop | Backpressure in the browser | Sender, buffer, receiver |
  | Darkroom | A ledger decides what "new" means | From the study |
  | Portfolio Watcher | Holdings rebuilt from trades | From the study |
  | Statsify | A history counted in the browser | From the study |
  | BeauVocab | A word list built by joining sources | The scheduler |
  | Mypdftools | Real engines, checked, with fallbacks | None unless it teaches |
- [ ] 8. **This map.** An article on the site itself: power diagrams, one terrain for all borders, minimal recolouring.
- [ ] 9. **Home below the map.** Four apps with real screenshots, status and links; the rest; about and reading as a map whose
  areas are page counts; contact.
- [ ] 10. **Remove the book.** Old cover, instruments, stylesheet, unused images and fonts. Keep `/work/showtracker/` redirecting.
- [ ] 11. **Verify.** Link check, axe-core, console errors, contrast, page weight, WebKit and Chromium, all sizes, both
  themes, keyboard only, reduced motion, JavaScript off. Then fresh eyes on every page for tells.

## What could go wrong, and the check for it

1. Rotating a phone mid-drag: layout switches and labels are refitted. Resize test in task 11.
2. Coming back with the browser's back button after a territory filled the screen: `pageshow` resets the map.
3. A finger scrolling the page must never grab a territory: 260 ms rest before a drag starts.
4. A fifth-colour flash must not hide names: the ink territory switches its text to paper.
5. An article opened directly, without the map: it uses the project's preferred colour.
