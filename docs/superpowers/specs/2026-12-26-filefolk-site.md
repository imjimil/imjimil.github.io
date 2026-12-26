# Filefolk's website, at /filefolk

Jimil gave free rein, so the choices below are Claude's calls. Change any of them.

## What it's for
People who came from Windows and miss how files worked there. In this order, they should: get what it is in five seconds, see the
real app move, find out what else it can do, trust it with their files, download it.

## What others do
ForkLift, Path Finder, Bear, CleanShot and Opal all open with a centred headline and a window under it. None lets you touch
anything. Panic's Nova is the one you remember, because it looks like nobody else. Raycast and others put a terminal command under
the button. macOS 26.4 and later warn when somebody pastes such a command, because fake download pages spread malware that way.

## The idea: cut and paste
What switchers miss most is `Ctrl+X`. Filefolk's icon is a folk-art bird cut from paper, with files for a tail. So the site is a paper
collage, and cutting and pasting is something you do on it: cut a file out of the bird's tail, paste it onto a chick that has none,
undo it. It's the product, its name and its icon in one gesture. After Jimil saw it: the bird stays, but the words lead with
what Filefolk is, a fast file manager with OneDrive, clouds and servers. This is the one loud thing. Everything else is quiet.

- Colour, all from the icon: marigold `#F6B43F`, petrol `#15363F`, vermilion `#D94E2D`, teal `#2C7A74`, white, mist `#E7EFEE`.
  Whole sections are one flat sheet of paper. No gradients, no glass, no grey card grids.
- Type: Londrina Solid for headlines, because its letters look cut with scissors. Wix Madefor Text for reading. Both hosted here.
- Edges: sheets meet in a slightly crooked cut, never a wave. Shadows are short, like paper lying on paper.
- Motion: only what answers a click or key, and the recordings. Reduced motion stops both.
- Left-aligned. No labels above headings, no numbered decoration, no arrows on buttons.

## Pages
| Page | What's on it |
|---|---|
| `/filefolk/` | Bird; speed; clouds and servers; five things it does; safety and sync; themes; the rest; download. Seven recordings |
| `guide/` | Yes to docs: the app's own Help, made from the same files, so nothing is written twice |
| `whats-new/` | From the same file as the app's What's New |
| `support/` | Install, permissions, common problems, remove it, contact |
| `privacy/`, `terms/` | Short, and only what is true of this app |
| `install.sh` | For the terminal, see below |

`scripts/site.py` in the app's repository writes the guide, What's New and the version on every page. It runs once per release.

## Download
The disk image is the main button. The terminal command is the second choice. Its script finds the newest release, checks that Apple
notarized it and that Jimil's certificate signed it, and only then puts it into Applications. It never uses sudo, never closes a
running Filefolk, and puts the old version back if something fails.

## Honesty
No made-up reviews, numbers or logos. Speeds come from `docs/performance.md`. What hasn't been tested with real servers is said beside
the feature, as in the app. "Free to download", not "free forever". Windows is named to describe, with a line that says Microsoft
isn't involved.

## Done when
Phone, tablet and desktop, light and dark, were looked at in a real browser; everything works with the keyboard; no link is broken; the
script was run for real into a spare folder and refuses a wrong signature.
