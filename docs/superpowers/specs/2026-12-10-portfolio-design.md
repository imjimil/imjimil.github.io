# Portfolio: "Collected Work"

Date: 2026-12-10. Owner: Jimil. Creative control was handed to the builder ("treat it like it's your website"), so
every call below is the builder's, made on the evidence in Jimil's repositories.

## Intent

A personal site at `/` that makes a visitor remember Jimil, then lets anyone who wants more read how each project
was engineered. `/folio/` and `/opal/` stay as they are; the portfolio links to them.

What the repos say about Jimil, and therefore what the site must feel like:

- He ships small, careful, finished software: Opal (Rust/Tauri, on-device semantic photo search), Folio (native iOS
  reader with a Metal page curl), TransDrop (WebRTC), Darkroom, Portfolio Watcher, and more.
- Most of it is local-first: no accounts, no uploads, no telemetry.
- His own design rules (Folio `AGENTS.md`, Opal `PRODUCT.md`): content is the interface, one accent, no gradients
  as decoration, no purple, no emoji, no cute copy, short editorial sentences, Reduce Motion respected.
- He measures things (Opal's nDCG bake-off, Darkroom's 1.3 s per post) and writes long, plain READMEs.

## Goals

- One memorable moment that could only belong to this person.
- Every project gets an engineering deep dive grounded in its real code: decisions, trade-offs, numbers.
- Exceptional on phones and desktops, light and dark, keyboard and screen reader.
- Fast and private: static files, no framework, no third-party requests, no trackers.

## Non-goals

Blog, CMS, analytics, contact form, CV download, skill bars, testimonials.

## Anti-goals (would be a failure even if it works)

- Template chrome: all-caps eyebrows, `A · B · C` meta strings, `→` on links, mono micro-labels, card grids.
- Scattered fade-up-on-scroll entrances.
- Invented facts, invented motives, or numbers not in the repos.
- Anything that sends a visitor's data anywhere (including Google Fonts).

## Concept

The portfolio is a cloth-bound book, *Collected Work*.

1. **The cover** is cobalt bookcloth with Jimil's name stamped in pale foil. It opens like a real book cover, hinged
   at the left spine, curling over a cylinder. The curl is Folio's own page-turn math (`PageCurl.metal`,
   `CurlEffect.fold()`, `CurlPath`) ported to WebGL, so the first thing a visitor touches is a piece of Jimil's
   engineering. Scroll opens it; a drag on the page pulls it by the corner. The back of the cover is a marbled
   endpaper, generated in the shader. Moving the pointer over the cover makes the foil catch the light.
2. **Contents**: chapters with leader dots, grouped in two parts.
3. **Preface**: who Jimil is, in four or five plain sentences.
4. **Chapters**: one spread per project. Left page: number, title, what it is, a short account, facts, links.
   Right page: a figure (video, screenshot, or a live instrument), with a caption.
5. **Index**: an alphabetical index of technologies and ideas, each pointing at chapter numbers. This replaces the
   usual skills grid and is genuinely useful to a recruiter scanning for "Rust" or "WebRTC".
6. **Colophon**: how the site itself is made, with real numbers (page weight, fonts, the shader port).
7. **Back cover**: cobalt again, with how to reach him.

Each chapter links to its **engineering notes** at `/work/<slug>/`: a long-form chapter page with sidenotes in the
margin, hand-drawn SVG diagrams, short code excerpts, and, where it teaches something, a live instrument.

Chapters are a real sequence, so numbering is honest here.

## Chapters

Part one, *Apps*: 1 Opal, 2 Folio, 3 TransDrop, 4 Darkroom, 5 Portfolio Watcher.
Part two, *Earlier and smaller*: 6 Mypdftools, 7 BeauVocab, 8 Statsify, 9 Graph colouring, 10 ShowTracker.

Left out: course repos and forks, `fluxmetric` and `ShelfSpace` (private, unreleased).

## Instruments (live, interactive)

| Where | What | Why |
|---|---|---|
| Cover | Folio's curl, in WebGL | The signature moment |
| Ch. 3 spread | Drop any file; watch it sliced into TransDrop's 64 KB chunks, locally | Shows the protocol, and proves nothing is uploaded |
| Opal notes | Reciprocal Rank Fusion of two ranked lists, with `k` | The core of the search |
| BeauVocab notes | The SM-2 variant from `srs.ts`; press Again/Hard/Good/Easy and see the next interval | Explains scheduling by doing it |
| Graph notes | FirstFit and CBIP colour the same online graph, vertex by vertex | The research result, visible |

Everything else is honest media: the Opal search video, App Store screenshots, repo screenshots, and screenshots
captured from the live deployments.

## Visual system

### Colour

| Name | Light | Dark | Job |
|---|---|---|---|
| paper | `#F4F4F1` | `#13151B` | page |
| paper-2 | `#E8E9E4` | `#1C1F27` | figure mats, code |
| ink | `#1B1E26` | `#E7E8EC` | text |
| ink-2 | `#565C68` | `#A3A8B3` | secondary text (≥ 4.5:1) |
| rule | `#D3D5CF` | `#2C303A` | hairlines, leader dots |
| cobalt | `#2440C2` | `#8FA3FF` (as text) | cloth, links, focus, the single accent |
| foil | `#E9ECF2` | same | stamped type on cloth |

Neutral, slightly cool paper (not cream). Cobalt is the only accent. The cover stays cobalt in dark mode.

### Type

- **Archivo** (variable, width 62 to 125, weight 100 to 900): cover title (expanded, heavy), chapter titles, UI.
- **Source Serif 4** (variable, optical size): preface, chapter text, notes, captions, running heads (italic).
- Code: the system monospace stack. No mono labels anywhere else.
- Self-hosted WOFF2, Latin subset.
- Scale (1.25 ratio from 18 px body on desktop, 17 px on phones); measure 60 to 68 characters; serif body
  line-height 1.55.

### Layout

Reference: Swiss-modern art books (cloth cover, stamped grotesk, asymmetric grid, generous margins, ragged-right
serif). Twelve-column grid on desktop. A spread is left page in columns 1 to 5, figure in columns 7 to 12.
Text is left-aligned, never justified. A running head sits at the top after the cover: name on the left, current
chapter in italic on the right. On phones a spread stacks: text, then figure.

```
desktop chapter spread
+---------------------------------------------------------------+
| Jimil Prajapati                               Opal (italic)   |
|                                                               |
|  1                          +--------------------------------+|
|  Opal                       |                                ||
|  Find a photo by how        |     figure / instrument        ||
|  it felt.                   |                                ||
|  paragraph ...              +--------------------------------+|
|  Platform   macOS, Windows   Fig. 1. caption, serif italic    |
|  Built with Rust, Tauri 2                                     |
|  Read the engineering notes                                   |
+---------------------------------------------------------------+
```

### Motion

One orchestrated moment: the cover. On load, if idle for 1.2 s, the bottom-right corner lifts a little and settles,
once. Everything else moves only in answer to the visitor (instruments, the running head's chapter change, focus).
`prefers-reduced-motion`: the cover is static HTML that scrolls away, and instruments step without animating.
No WebGL: the same static cover.

### Copy

First person, plain, specific. Numbers only from the repos. No exclamation marks, no "passionate", "seamless",
"leverage", "cutting-edge". Buttons say what happens.

## Engineering notes template

Running head; chapter opener (number, title, standfirst, facts, links); then sections in this order where they
apply: *The problem*, *Shape of the system* (SVG diagram), *The hard parts* (two to four, each a decision with its
trade-off and a short real excerpt), *Numbers*, *What I'd change*; then a link to the next chapter.
Sidenotes float in the right margin on wide screens and sit inline, indented, on phones.

Private-repo care: Folio's repo is private. Notes describe its techniques and quote short excerpts of the curl
shader and geometry (the same math the site ships). ShowTracker's notes are a retrospective and must not point at
the credentials committed in its config file; that is reported to Jimil privately.

## Approaches considered

1. **Static HTML/CSS/vanilla JS, no build** (chosen). Matches `/folio/` and `/opal/`, deploys as-is on GitHub
   Pages, zero dependencies, fastest pages. Cost: the shared header is repeated across eleven HTML files.
2. **Astro static build.** Components and Markdown for the notes, but adds Node, a build, and a deploy workflow
   for eleven pages. Not worth it.
3. **A WebGL-first experience (three.js scene).** The common "creative developer" route; heavy, hurts reading
   and accessibility, and says nothing specific about Jimil.

## Files

```
index.html                 home: cover, contents, preface, chapters, index, colophon, back cover
404.html
favicon.svg, og.jpg
_config.yml                excludes docs/ from the Pages build
assets/site.css            tokens, type, running head, spreads, notes layout
assets/cover.js            WebGL cover (curl port), scroll and drag
assets/home.js             running head, chunker instrument, video play-in-view
assets/notes.js            RRF, SM-2 and graph-colouring instruments
assets/lib.js              pure logic shared by the instruments and the tests
assets/fonts/              Archivo, Source Serif 4 (woff2)
assets/img/<slug>/         screenshots (webp/jpg)
work/<slug>/index.html     ten engineering-notes pages
tests/lib.test.js          node assertions for lib.js
```

## Verification

- `node tests/lib.test.js` (curl fold geometry, RRF, SM-2, FirstFit, CBIP, chunk counts).
- Headless Chrome: screenshots of every page at 1440x900 and 390x844, light and dark, cover at several scroll
  positions; no console errors; every internal link resolves; axe-core with no serious violations.
- Reduced-motion and no-WebGL paths screenshotted.

## Left to the builder

Exact copy, diagram drawings, image crops, chapter figure choices, the endpaper marbling recipe.
