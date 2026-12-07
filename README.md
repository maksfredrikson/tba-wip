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
| `guide-halftone/` | The halftone draft of version 2 of the guide. A proposal, not approved | Copied from the kit's exploration `2026-12_halftone-guideline` as it stood when `sync.sh` last ran. The eight reference pictures by other people are left out: a description and a link stand in their place |
| `templates/` | Templates and the first batch | Page written by hand. `content-kit/` holds the copied templates, working files, explorations and contact sheets |

## Refreshing it

```bash
./sync.sh
```

The script copies the current state of the prototype, the sky gradient and the content kit into this folder. It does not change the sources and does not touch the pages written by hand. It ends with a check for local paths, email addresses and private links in the copies. Look at the result, then commit and push.

`tools/frame.py` puts the site's top bar round a copied page, so the page leads back into the site. `sync.sh` runs it on the guide, the halftone draft, the templates, the recap working files and the explorations.

`tools/outside.py` takes other people's pictures out of a copied page. Anyone with the link can open this site, so references by other photographers and printers are not copied to it. A box with the picture's description and a link to it takes the place of each one. `sync.sh` runs it on the halftone draft, and it also turns the link to the reference board into plain text, because that address names a person.
