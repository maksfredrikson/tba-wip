# The Breathing App: work in progress

A small site that gathers five pieces of work for the team to look at. It is a snapshot. The work itself lives in other folders, and this site shows copies of it.

The first piece, the V2 strategy, is not on this site. It is a page in the TBA Notion space (Product, "OG V2 strategy: workouts, navigation, onboarding"), open to members of the space, and the front page links to it. Keep it that way: it holds prices and plans that do not belong on a page anyone can open.

The site is live at https://maksfredrikson.github.io/tba-wip/. Anyone with the link can open it, and the files of this repository are public on GitHub as well. Search engines are asked to skip the pages. Every push to `main` is published, so keep private links, private documents and other people's pictures out of it.

## Pages

| Address | What it is | Where it comes from |
|---|---|---|
| `/` | Front page: the sky gradient fills the first screen, the five pieces follow | Written by hand: `index.html`, `site.css` |
| `prototype/v2/` | Home and onboarding prototype, V2 | Copied from the prototype folder |
| `sky/` | Sky gradient: demo, stills, video, snippet | Page written by hand. Demo, library and media copied from the sky gradient folder |
| `guide/` | The content guide, version 1, the one in force | Copied from the content kit, with the site's bar put round it |
| `guide-halftone/` | The halftone draft of version 2 of the guide. A proposal, not approved. It has two tabs for the typeface, which a link can open: `#archivo` and `#merriweather` | Copied from the kit's exploration `2026-12_halftone-guideline` as it stood when `sync.sh` last ran. The eight reference pictures by other people are left out: a description and a link stand in their place |
| `templates/` | Templates and the first batch | Page written by hand. `content-kit/` holds the copied templates, working files, explorations and contact sheets |

## The look

The site's own pages are set in the look of the halftone draft of the content guide, to try it on: Archivo in two weights, labels in IBM Plex Mono capitals with slashes, white type on the app's black, one 4 px rule, lines of dots, and each piece's number as a screen of dots (`img/num-screen.svg`). Two things keep the app's own look: the first screen of the front page, which is the sky with its serif title, and the buttons. The copied pages keep the look they were made in. Only the bar that `tools/frame.py` puts round them follows the site.

## Refreshing it

```bash
./sync.sh
```

The script copies the current state of the prototype, the sky gradient and the content kit into this folder. It does not change the sources and does not touch the pages written by hand. It ends with a check for local paths, email addresses and private links in the copies. Look at the result, then commit and push.

`tools/frame.py` puts the site's top bar round a copied page, so the page leads back into the site. `sync.sh` runs it on the guide, the halftone draft, the templates, the recap working files and the explorations.

`tools/outside.py` takes other people's pictures out of a copied page. Anyone with the link can open this site, so references by other photographers and printers are not copied to it. A box with the picture's description and a link to it takes the place of each one. `sync.sh` runs it on the halftone draft, and it also turns the link to the reference board into plain text, because that address names a person.

`tools/scale.py` changes how the copies show their frames small. The kit does it with `zoom`. Safari does not draw text under 9 px when zoom is what made it that small, so on an iPhone, and in Safari on a Mac, the small labels came out too big, ran off their frames and pushed the layouts out of shape. Chrome was not affected. In the copies a frame is zoomed only as far as its smallest type, 22 px, stays at 9 px, and a transform shrinks it the rest of the way. A short script added to each page (`tools/scale.js`) gives every frame shrunk that way the room of its small size. A transform alone would be simpler, but Safari then keeps each frame in memory at its full size: measured at an iPhone's pixel density, about 700 MB for a screen of frames, against 100 to 180 MB this way and 50 to 85 MB with zoom alone. `sync.sh` runs it on the content kit and the halftone draft. It stops with a message if a style sheet shrinks anything that is not a frame, or uses zoom in a way it cannot read. If a frame ever carries type smaller than 22 px, Safari will draw that type too big again: `SMALLEST` at the top of the script is the number to change. If the kit itself stops using zoom, this step finds nothing to change.
