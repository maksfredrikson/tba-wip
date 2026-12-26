# The Breathing App: work in progress

A small site that gathers the team's work in progress, 22 pieces in three groups, for the team to look at. It is a snapshot. The work itself lives in other folders, and this site shows copies of it.

The first piece, the V2 strategy, is not on this site. It is a page in the TBA Notion space (Product, "OG V2 strategy: workouts, navigation, onboarding"), open to members of the space, and the front page links to it. Keep it that way: it holds prices and plans that do not belong on a page anyone can open.

The site is live at https://maksfredrikson.github.io/tba-wip/. Anyone with the link can open it, and the files of this repository are public on GitHub as well. Search engines are asked to skip the pages. Every push to `main` is published, so keep private links, private documents and other people's pictures out of it.

## Pages

| Address | What it is | Where it comes from |
|---|---|---|
| `/` | Front page: the sky gradient fills the first screen, then three tabs (App, Research and plans, Brand and website), the newest piece first in each | Written by hand: `index.html`, `site.css` |
| `screens/cleanup/`, `screens/walk/`, `screens/workouts/`, `screens/recap/` | Four design canvases as pages of screens: every board as a picture, row by row, with the canvas's notes. Boards that respond to taps open on their own from `play/`, run by `screens/dc-lite.js`. `#artboard-<Name>` and `#play-<Name>` link to one board | Drawn from the Claude design canvases on 17 Dec 2026 |
| `experience-map/` | The OG experience map. Its black step numbers open the screens on this site | Copied from its Claude page, figures taken out |
| `onboarding/` | The 2.5.6 build step by step, with its screenshots. `#paywall` and the other step names open one step | Copied from its Claude page, figures taken out |
| `onion/` | Onion skins: the 2.5.6 build under the rebuild, with the reskin layers | Copied from its Claude page |
| `dotted-ball/` | Dotted ball, study 3 | Copied from its Claude page |
| `sand-figures/` | Sand figures, study 2: sand on a round or square vibrating plate that gathers into another figure with every breath in and is carried apart by slow air on the breath out | Copied from its Claude page on 26 Dec 2026, with the site's bar put round it by `tools/frame.py` (`--band --width 560px --pad 20px`) |
| `docs/<name>/` | Six written proposals: find-your-pace, analytics, website-architecture, ds-reconciliation, ds-gap-map, new-visual-language | Exported from Claude Docs on 17 Dec 2026, figures taken out |
| `prototype/v2/` | Home and onboarding prototype, V2 | Copied from the prototype folder |
| `sky/` | Sky gradient: demo, the thirteen skies as backgrounds with the type each can carry, video, snippet | Page written by hand, the table of skies included. Demo, library and media copied from the sky gradient folder |
| `guide/` | The content guide, version 2: the halftone guideline. The only guide on the site, and it holds only rules. It opens in the two typefaces the recap is set in: Merriweather for the big numbers, Archivo for the rest. A second tab shows Archivo alone. A link can open either: `#merriweather` or `#archivo` | Copied from the kit's file `content-guideline_halftone.html` as it stood when `sync.sh` last ran, with the site's bar put round it. The eight reference pictures by other people are left out: a description and a link stand in their place |
| `guide-halftone/` | The guide's old address, from when it was a draft. It forwards to `guide/` and keeps the tab | Written by hand |
| `templates/` | The six templates, the 2026 recap made with them, and how a piece gets made | Page written by hand. `content-kit/` holds what it shows: the kit with its templates, the recap working files, and a picture of each (`content-kit/sheets/`), all copied |

## Figures taken out

Maks, 17 Dec 2026: publish the prototypes and documents, but not the app's figures. The copies leave out the analytics figures (users, rates, event counts, revenue), planned prices and the terms of the year-end offer. Each one is replaced where it stood by a small dashed tag, "figure removed" or "price removed", and each page that lost some says so in a dashed box at the top, so the gaps show. The front page carries the same box. It asks the founders' open question: how do we share these? The Feature Insights deck is all figures, so only its cover is here, with its one figure marked too. The live App Store price ($44.99 a year) stays, because the store shows it to anyone.

Artists' photos (Maejor, NTHNL) are shown as coarse blocks in the copied screenshots, because the permission for NTHNL's photo is still open.

## No blue ink

Version 1 of the guide was paper and one blue ink (`#1D4FD8`), with a flat blue ball. Maksim replaced it with halftone, and the site does not show it any more: not the old guide, not the first set of templates, not the first recap, not the explorations. `sync.sh` keeps it that way with `tools/noblue.py`, which looks at pictures and counts the pixels in that blue. It copies nothing from the kit while the pictures of the kit's templates show the ink, stops if a copied picture does, and leaves out of the guide's copy any frame that paints it, such as a "Not" example. Before pushing, look at the pages: no blue ball anywhere.

## One page for each kind of thing

Maksim, 8 Dec 2026: the backgrounds and samples of the sky go on the sky gradient page, the templates on the templates page, only guides stay in the guideline, and the samples of images go to the bottom, above the good and bad examples.

- `sky/` holds the thirteen skies as backgrounds: under each still the colour of type it takes, then the table of what each sky can carry, then how the guide's frames and the model differ. This is written by hand from the guide's own figures of 8 Dec 2026. If the skies are tuned again, read the figures again.
- `templates/` holds the templates, the recap, and the route of a piece. A layout belongs in the kit's templates, not in the guide: the page shows whatever the kit holds.
- `guide/` holds the rules. Its last sections are the store's look, then Photographs, then "Good and not", then the list of what is not decided. It names three types of content, halftone, overprint and the manual with an infographic, and shows frames of each: Maksim asked for the manual type to be in the guide on 8 Dec 2026, so those frames are not layouts to move out.

`tools/distribute.py` makes the guide's copy match, whatever the source holds. It cuts the skies and their table, the table that compares the guide's skies with the model, frames headed "C on the templates", and the section "Making a piece". It moves "The store and the app" and "Photographs" to sit right above "Good and not", numbers the sections again and rewrites every "section NN" in the text. If the source is already laid out this way, it changes nothing. It ends with an error, and `sync.sh` stops, if the copy does not come out as described. It cannot tell a new block that is not a rule: when the guide gains a section, read it and decide where it belongs.

The same script does three smaller things to the copy. Where the text names "the sky gradient page" or "the templates page", the words become a link to that page. It shortens the page's title to "TBA Content Guideline". Until 16 Dec 2026 it also rewrote the opening lines, because the source called the guide a draft; the source now says itself that it is version 2 and that the team saw it on 8 Dec, so the copy leaves the opening as written. Last, it repairs one line of the guide's script: with the skies gone, the source stopped filling in the figures it measures as the page loads, and the typeface table read "sets at – px". The copy fills them in again.

## The front page

The first screen is the sky with the title on it. The title is Merriweather Black at its largest optical size, the cut with heavy stems and thin hairlines (Maksim, 8 Dec 2026). The way down to the pieces is an arrow and nothing else.

The pieces sit in three tabs, newest first in each. Without scripts the three groups show one after the other. An address can open a tab (`#app`, `#research`, `#brand`) or a piece by its id, and the tab that holds it opens. The pieces carry no bar and no number. Each is a picture, a title, its state and its buttons, and space keeps them apart. The inner pages name their piece in the top bar, without a number.

The strategy has no picture of its own, so its card shows a frame made in `site.css`: a sky from the model, the ball of dots, and one line from the strategy. Nothing else goes in it. It had a label row over a rule ("TBA V2 / Strategy" and the date), and Maksim had that taken out on 8 Dec 2026.

The guide's card shows one frame of each type of content, in the guide's order: halftone, overprint, manual. `sync.sh` draws all three from the guide itself with Chrome, each from a frame it finds by name: "whole frame, sky" (`img/guide-halftone.jpg`), "C, the mark" (`img/guide-overprint.jpg`) and "manual, instruction plate" (`img/guide-manual.jpg`). So the pictures show the guide as it is, in the typefaces it opens in. If the guide renames one of these frames, the script says it found none and the old picture stays: give `sync.sh` the new name.

## The look

The site's own pages are set in the look of the content guide: Archivo in two weights, labels in IBM Plex Mono capitals with slashes, white type on the app's black, one 4 px rule, and lines of dots. Two things keep the app's own look: the first screen of the front page, which is the sky with its serif title in the app's lemon, and the buttons. The copied pages keep the look they were made in. Only the bar that `tools/frame.py` puts round them follows the site.

## Refreshing it

```bash
./sync.sh
```

The script copies the current state of the prototype, the sky gradient and the content kit into this folder. It does not change the sources and does not touch the pages written by hand. It ends with a check for local paths, email addresses and private links in the copies. Look at the result, then commit and push.

The recap's pictures come from the latest round in the kit's `exports/` folder: the highest number that holds a carousel sheet. `RECAP_ROUND=v3 ./sync.sh` shows another round. Pictures of a piece the round does not hold are removed. The kit's own tools (`render.sh`, `render-video.cjs` and the like) are not copied: the copy is for looking at.

The picture of each template is the kit's own contact sheet. If the kit has none, or its sheet is older than the template, `sync.sh` makes one itself with Chrome, the way the kit's `render.sh` does, and says so. The picture test for blue runs on it as on the others.

`tools/frame.py` puts the site's top bar round a copied page, so the page leads back into the site. `sync.sh` runs it on the guide, the templates and the recap working files.

`tools/lost.py` names the frames and headings the guide's copy has lost since the last commit, and `sync.sh` runs it right after copying the guide. It stops nothing, because a frame can be taken out on purpose. If it prints a list nobody meant, the guide's source lost something by accident: do not push, and tell the marketing stream. That happened on 8 Dec 2026, when an edit dropped the Halftone rules and the start of "The gradient". The guide's own self-check did not see it, because it only looks at the frames that are there.

`tools/outside.py` takes other people's pictures out of a copied page. Anyone with the link can open this site, so references by other photographers and printers are not copied to it. A box with the picture's description and a link to it takes the place of each one. `sync.sh` runs it on the guide, and it also turns the link to the reference board into plain text, because that address names a person.

`tools/scale.py` changes how the copies show their frames small. The kit does it with `zoom`. Safari does not draw text under 9 px when zoom is what made it that small, so on an iPhone, and in Safari on a Mac, the small labels came out too big, ran off their frames and pushed the layouts out of shape. Chrome was not affected. In the copies a frame is zoomed only as far as its smallest type, 22 px, stays at 9 px, and a transform shrinks it the rest of the way. A short script added to each page (`tools/scale.js`) gives every frame shrunk that way the room of its small size. A transform alone would be simpler, but Safari then keeps each frame in memory at its full size: measured at an iPhone's pixel density, about 700 MB for a screen of frames, against 100 to 180 MB this way and 50 to 85 MB with zoom alone. `sync.sh` runs it on the guide and the content kit. It stops with a message if a style sheet shrinks anything that is not a frame, or uses zoom in a way it cannot read. If a frame ever carries type smaller than 22 px, Safari will draw that type too big again: `SMALLEST` at the top of the script is the number to change. If the kit itself stops using zoom, this step finds nothing to change.
