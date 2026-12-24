# Four colours: the redesign of imjimil.github.io

Date: 2026-12-24. Owner: Jimil. Branch: `redesign`. Replaces "Collected Work" (2026-12-10).
Creative control was handed to the builder. Calls below are the builder's unless marked **asked for**.

## Intent

A personal site that experienced engineers and designers remember, and that proves its claims while they watch.
It markets the apps and carries engineering articles deep enough to be read by someone who does this for a living.

## Asked for

- An entirely new design language: palette, type, layout. Good on phone, iPad and desktop.
- `/opal`, `/fluxmetric`, `/folio`, `/filefolk` untouched. (`/marquee` is the same kind of page, so it is untouched
  too. `/filefolk` does not exist in this repo yet.)
- Engineering notes stay, and get deeper. Projects studied from their code, not their READMEs. New projects included.
- Never reads or looks machine-made.

## The idea

Jimil's research is online graph colouring. The best-known fact in that field is that four colours are enough for any
map. So the site is a map, and it obeys the theorem.

The home page is a political map. Every project is a territory. A solver colours it so that no two neighbours match.
Drag a name and the borders move, the areas rebalance and the colours are solved again, changing as few territories as
possible. Follow a territory and it grows to fill the screen, and that is the project's article.

It fits the brief in a way a theme would not: *responsive layout is the theorem*. Any screen makes a different map, and
four colours are still enough.

## Laws

1. **Four colours, ink and paper.** Nothing else, apart from what is inside a screenshot.
2. **No two neighbours share a colour.** On the map, between page sections, and inside figures. A test checks the map.
3. **No lines.** No rules, outlines, cards, shadows or gradients. If two things must be told apart, colour does it.
   A line may only be drawn where the subject is a line: an edge in a graph, a path, a chart series.
4. **Borders wander, text does not.** Territory edges are irregular. Type sits on a strict grid.
5. **If it moves, it is computing something** or answering the visitor.
6. **A border means something.** Neighbouring projects share a piece of engineering, and the site says what.

## Colour

| Name | Light | Job |
|---|---|---|
| pink | `#FBC8D5` | territory |
| marigold | `#EDB200` | territory |
| green | `#3FA173` | territory |
| blue | `#78AEF0` | territory |
| ink | `#0E0E0E` | all text |
| paper | `#FFFFFF` | reading |

The four sit on a lightness ladder (OKLCH L 0.88, 0.79, 0.74, 0.64) found by search, so neighbours stay apart under
protanopia, deuteranopia, tritanopia and in greyscale. Ink on every one of them passes 4.5:1. Dark mode is a night
printing of the same map: the same hues at low lightness with pale text, measured the same way.

## Type

- **Anek Latin** (Ek Type, OFL), variable in width 75 to 125 and weight 100 to 800. Names, headings, labels, UI. Each
  territory's name picks the width and size that fill its territory, so the type is part of the map.
- Reading face and code face: chosen from the research report, tested in a real article before committing.
- Self-hosted WOFF2, Latin subset. No third-party requests.

## Pages

**Home**
1. The map. The home territory holds the name, a short introduction and one instruction. Every territory shows a name
   and, where it fits, one line on what the thing does. Desktop and iPad landscape: the height of the screen. Phone and
   iPad portrait: as tall as it needs, because the introduction has a guaranteed minimum area.
2. The apps: Folio, Opal, Marquee, FluxMetric. Full-width territories with wandering borders between them, real
   screenshots, status, price, store and site links, and the article.
3. Everything else: the web projects, the toys, the research, and Filefolk as work in progress.
4. About: Toronto, Concordia, what I read. The bookshelf becomes a map whose areas are page counts.
5. Contact, and a link to the article on how this site works.

**Article** (`/work/<slug>/`, existing addresses kept): a header in the project's colour, a paper column to read on,
full-width figures in the four colours, live wherever doing teaches more than reading, side notes in the margin.
It ends with its neighbours on the map and what each shares.

**An article about this site**: power diagrams, borders that never tear, and Kempe chains, all live.

## The map engine

- Territories are the cells of a power diagram, cut by half-plane clipping. Each has a target area. Its weight chases
  that target every frame, which is both the layout method and the animation.
- Borders are straight edges pushed through one fixed noise field. Both sides of a border are the same points, so there
  are no gaps, and dragging makes a border slide through terrain instead of wobbling.
- The colouring is an exact search that prefers each territory's current colour.
- A label is the largest box that fits its cell: a three-variable linear program, small enough to solve by trying every
  triple of constraints.
- The map is real HTML links over SVG. Without JavaScript it is a plain list. Dragging has a keyboard equivalent.
  Reduced motion removes the relaxation, not the map.

## Approaches considered

1. **The four-colour map** (chosen). It comes from his research, is interactive for a reason and suits every screen.
2. **A ball run through every project**, each contraption a real algorithm. Memorable, but the path is fragile across
   screen sizes and it would compete with the articles.
3. **A museum of working models.** Good, and kept: it is how the article figures work. As a home page it needed a
   framing device, and the map is a better one.

## Constraints

- Static files on GitHub Pages. A small Node script builds articles from sources; its output is committed.
- No framework, analytics, cookies or third-party requests.
- Numbers only from the repos or from commands that were run. Private repos (Folio, FluxMetric, Filefolk) are described
  by technique; no limits, endpoints, prompts or weaknesses.
- Credit is accurate: Marquee began as a team project.

## What would make this a failure

- It looks like a Voronoi demo, or like a children's app.
- The map is clever and nobody can find Folio in five seconds.
- An article claims a scale the project does not have.
- Any sentence a reader has seen on another developer's site.
