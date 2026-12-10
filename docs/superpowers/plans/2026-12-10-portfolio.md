# Portfolio ("Collected Work") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the root redirect with a book-like portfolio whose cover turns with Folio's curl math, plus ten engineering-notes pages.

**Architecture:** Static HTML, one shared stylesheet, three small ES modules (cover, home, notes) over one pure-logic module that Node tests import. No build step; GitHub Pages serves the repo as-is.

**Tech Stack:** HTML, CSS (custom properties, container-free grid), vanilla JS modules, WebGL 1, self-hosted WOFF2. Test/QA tooling (playwright-core, axe-core) lives in the scratchpad, never in the repo.

**Spec:** `docs/superpowers/specs/2026-12-10-portfolio-design.md`

## Global Constraints

- No third-party requests from any page. Fonts, images, video are same-origin.
- No dependency in the repo. No build step.
- Colours exactly as the spec's table; cobalt `#2440C2` is the only accent.
- Fonts: Archivo (wdth 62–125) and Source Serif 4 (opsz), Latin subset WOFF2.
- Copy: first person, sentence case, no exclamation marks, no all-caps labels, no `·` meta strings, no `→` on links, numbers only from the repos.
- `prefers-reduced-motion` and no-WebGL get a static cover. Every interactive control is keyboard-reachable with a visible focus ring.
- `/folio/` and `/opal/` are not restyled.

## Review Focus

1. Window resized or phone rotated mid-curl: texture and fold must re-fit with no stretched text. (Task 3: resize handler re-renders texture; QA screenshot after viewport change in Task 7.)
2. Visitor lands at `/#chapter-3` or reloads mid-page: cover must already be open, not covering the target. (Task 3: progress computed from current scroll on init; QA in Task 7.)
3. A 0-byte or multi-GB file dropped in the chunker: no hang, no full read into memory. (Task 2: `chunkCount(0) === 0`; chunker reads lazily, caps visual cells.)
4. WebGL context lost (backgrounded tab on iOS): cover falls back to static. (Task 3: `webglcontextlost` handler.)
5. Dark mode: screenshots and diagrams must stay legible. (Task 5 diagrams use `currentColor`; QA dark screenshots in Task 7.)

---

### Task 1: Foundations (fonts, tokens, shared CSS, Pages config)

**Files:** Create `assets/fonts/*.woff2`, `assets/site.css`, `_config.yml`, `favicon.svg`.

- [ ] Download Archivo and Source Serif 4 (normal + italic) variable WOFF2, Latin subset, from the Google Fonts CSS2 API into `assets/fonts/`.
- [ ] `_config.yml`: `exclude: [docs, tests]`.
- [ ] `site.css`: `@font-face`, colour tokens (light + `prefers-color-scheme: dark`), type scale, running head, spread grid, notes layout with sidenotes, figure/caption, focus ring, reduced motion.
- [ ] Commit: `Portfolio: fonts, tokens and shared styles`.

### Task 2: Pure logic + tests

**Files:** Create `assets/lib.js`, `tests/lib.test.js`.

**Produces:**
- `curlFold(size:{w,h}, grab:{x,y}, point:{x,y}, progress:number) -> {origin:{x,y}, normal:{x,y}, radius:number, active:boolean}` (port of `CurlEffect.fold()`, grab/point in pixels, spine at x=0).
- `curlPoint(grab:{x,y}, end:{x,y}, arc:number, t:number) -> {x,y}` (port of `CurlPath.base`).
- `rrf(lists: Array<[weight:number, items:string[]]>, k:number) -> Array<[item:string, score:number]>`.
- `processRating(state, rating:'again'|'hard'|'good'|'easy', now:number) -> state` (port of BeauVocab `srs.ts`).
- `firstFit(order:string[], edges:[string,string][]) -> Map<string,number>`; `cbip(order, edges) -> Map<string,number>`.
- `chunkCount(bytes:number, chunk=65536) -> number`.

- [ ] Write `tests/lib.test.js` with `node:assert`: fold inactive when point==grab; grabbed corner lands on `point` after rolling (origin + normal·(πr/2) is the midpoint); radius clamps to `max(24, 0.09w)`; RRF of `[[1,['a','b']],[1,['b','c']]]` k=60 ranks `b` first; SM-2 from fresh: good→1 day, good→3, good→round(3·2.5)=8; again resets to 1; ease never below 1.3; FirstFit on path a-b-c in order gives 1,2,1; CBIP proper colouring on a bipartite graph; `chunkCount(0)=0`, `chunkCount(65536)=1`, `chunkCount(65537)=2`.
- [ ] Run `node tests/lib.test.js`, expect failure; implement; run, expect `ok`.
- [ ] Commit: `Portfolio: tested logic for the curl, fusion, scheduling and colouring`.

### Task 3: The cover (WebGL curl)

**Files:** Create `assets/cover.js`. **Consumes:** `curlFold`, `curlPoint`.

- [ ] Fragment shader: direct GLSL port of `PageCurl.metal`; front = procedural cloth (cobalt + weave) mixed with foil text mask from a 2D-canvas texture; back = procedural marbled endpaper sampled at the source coordinate; foil sheen follows pointer.
- [ ] Texture: draw the HTML cover's text into a canvas at the measured DOM rects, same fonts, DPR ≤ 2. Re-render on resize and after `document.fonts.ready`.
- [ ] Progress = scroll through the `.cover` section (sticky, 240svh). Drag on the cover maps horizontal travel to `scrollTo`; vertical pointer offset sets the grab height (corner near top/bottom like `CurlPath.dragged`). Release snaps open/closed with smooth scroll.
- [ ] One idle lift of the corner after 1.2 s, once. Fallbacks: reduced motion, no WebGL, context lost → static cover class.
- [ ] Commit: `Portfolio: the cover opens with Folio's page curl`.

### Task 4: Home page

**Files:** Replace `index.html`; create `assets/home.js`, `assets/img/<slug>/*`, `og.jpg`.

- [ ] Gather images: Folio and Opal from their folders; repo screenshots for TransDrop, Darkroom, Portfolio Watcher, Statsify, ShowTracker; capture live-site screenshots for Mypdftools, BeauVocab, Graph colouring. Encode WebP (ffmpeg) at ≤ 1600 px.
- [ ] Sections: cover, contents (two parts, leader dots), preface, ten chapter spreads, index of technologies, colophon, back cover.
- [ ] `home.js`: running head shows the current chapter (IntersectionObserver); Opal video plays only in view; TransDrop chunker instrument (`chunkCount`, lazy `Blob.slice`, grid capped at 256 cells, honest byte counts).
- [ ] Commit: `Portfolio: home page with contents, ten chapters and an index`.

### Task 5: Engineering notes (ten pages)

**Files:** Create `work/{opal,folio,transdrop,darkroom,portfolio-watcher,mypdftools,beauvocab,statsify,graph-colouring,showtracker}/index.html`, `assets/notes.js`.

- [ ] Template per spec. Facts and excerpts only from the gathered sources. Inline SVG diagrams using `currentColor`.
- [ ] `notes.js` instruments: RRF (Opal), SM-2 (BeauVocab), FirstFit vs CBIP (Graph colouring). Each is a `<figure>` with buttons/inputs and a live region for results.
- [ ] Each page ends with a link to the next chapter; the last links back to contents.
- [ ] Commit: `Portfolio: engineering notes for every project`.

### Task 6: Edges

**Files:** Create `404.html`; modify `folio/index.html`, `opal/index.html` footers only (one link back to `/`).

- [ ] Commit: `Portfolio: 404 page and links home from Folio and Opal`.

### Task 7: Verification

- [ ] `node tests/lib.test.js` → ok.
- [ ] Scratchpad playwright-core with system Chrome: every page at 1440×900 and 390×844, light and dark; cover at progress 0, 0.35, 0.7, 1; reduced-motion; `/#chapter-3` deep link; resize mid-curl. Zero console errors. Read every screenshot and fix what's wrong.
- [ ] Link check: every same-origin `href`/`src` resolves to a file.
- [ ] axe-core on home and one notes page: no serious or critical violations.
- [ ] Commit fixes.
