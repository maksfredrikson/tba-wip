#!/bin/bash
# Refresh the snapshots this site shows.
#
# The work lives in three places on Maksim's Mac. This script copies what the site needs from them:
#   og/prototype-home   -> prototype/     the V2 clickable and its pictures
#   og/sky-gradient     -> sky/           the demo, the library, sample stills and videos
#   TBA/ASO/ContentKit  -> guide/         the content guide: only its rules, with the site's bar put round it
#                       -> content-kit/   the kit with its templates, the recap working files, and pictures of both
#                       -> img/           three frames for the front page, one of each type of content, drawn from the guide itself
#
# It never changes the sources. Pages written by hand are not touched: index.html, site.css, sky/index.html,
# templates/index.html and guide-halftone/index.html (the guide's old address, which forwards to guide/).
# The strategy is not on the site: it is a page in Notion, and index.html links to it.
#
# The site shows one guide and no blue ink. Version 1 of the guide (paper and one blue ink, #1D4FD8) and everything
# made in it are not copied: the first set of templates, the first recap, the explorations.
#
# Each kind of thing has one page (tools/distribute.py): the skies as backgrounds are on sky/index.html, the
# templates and the route of a piece on templates/index.html, and the guide keeps the rules. Both of those pages
# are written by hand: if the guide's skies or their figures change, change the table on sky/index.html too.
#
# Usage: ./sync.sh     then look at the result, commit and push.

set -euo pipefail
cd "$(dirname "$0")"

OG="${OG:-$HOME/Git/tba/og}"
KIT="${KIT:-$HOME/Library/Mobile Documents/com~apple~CloudDocs/TBA/ASO/ContentKit}"
SKY="$OG/sky-gradient"
PROTO="$OG/prototype-home"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"

# The guide is one file, built by marketing: the halftone guideline. It is copied as it stands when this runs.
# If the file moves, give its new place: GUIDE=/path/to/file.html ./sync.sh
GUIDE="${GUIDE:-$KIT/explorations/2026-12_halftone-guideline/content-guideline_halftone.html}"

for d in "$PROTO/v2" "$SKY/dist" "$KIT/kit"; do
  [ -d "$d" ] || { echo "Missing source folder: $d" >&2; exit 1; }
done
[ -f "$GUIDE" ] || { echo "Missing the guide: $GUIDE" >&2; exit 1; }

# jpg <source picture> <destination.jpg> [longest side in px]: a lighter copy for the web. Never enlarges.
jpg() {
  if [ ! -f "$1" ]; then echo "  skipped, not found: ${1##*/}" >&2; return 0; fi
  mkdir -p "$(dirname "$2")"
  local w h
  w=$(sips -g pixelWidth "$1" | awk '/pixelWidth/{print $2}')
  h=$(sips -g pixelHeight "$1" | awk '/pixelHeight/{print $2}')
  if [ -n "${3:-}" ] && { [ "$w" -gt "$3" ] || [ "$h" -gt "$3" ]; }; then
    sips -s format jpeg -s formatOptions 82 -Z "$3" "$1" --out "$2" >/dev/null
  else
    sips -s format jpeg -s formatOptions 82 "$1" --out "$2" >/dev/null
  fi
}

# sheet <working file> <picture.png>: a contact sheet of a working file's frames, made here with Chrome the way the
# kit's render.sh makes one (six to a row, each a quarter of its size). For a template the kit has no picture of.
sheet() {
  local size w h n cols=6 gap=24 rows abs url
  size="$(grep -o 'name="kit-size" content="[0-9]*x[0-9]*"' "$1" | grep -o '[0-9]*x[0-9]*' | head -1)"
  n="$(grep -c '<section class="slide' "$1")"
  [ -n "$size" ] && [ "$n" -gt 0 ] && [ -x "$CHROME" ] || return 1
  w="${size%x*}"; h="${size#*x}"; rows=$(( (n + cols - 1) / cols )); [ "$n" -lt "$cols" ] && cols="$n"
  abs="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
  url="file://$(python3 -I -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$abs")?sheet=1"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=9000 \
    --window-size="$((cols * (w / 4) + (cols + 1) * gap)),$((rows * (h / 4) + (rows + 1) * gap))" \
    --user-data-dir="${TMPDIR:-/tmp}/tba-team-site-chrome" --screenshot="$2" "$url" >/dev/null 2>&1
  [ -s "$2" ]
}

# still <kit page.html> <frame name> <picture.jpg>: one named frame of a kit page, drawn by Chrome at its exact size
# the way the kit's render.sh draws a still, and saved 640 px wide. The frame is found by its data-name, so it is
# still the right one after the page gains or loses frames. Says so, and leaves the old picture, if it cannot.
still() {
  local size n abs url png
  size="$(grep -o 'name="kit-size" content="[0-9]*x[0-9]*"' "$1" | grep -o '[0-9]*x[0-9]*' | head -1)"
  n="$(python3 -I -c '
import re, sys
page = open(sys.argv[1], encoding="utf-8").read()
page = page[page.find("<body"):]
page = re.sub(r"<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>", "", page, flags=re.S)
names = []
for tag in re.findall(r"<section\b[^>]*>", page):
    c = re.search(r"class=\"([^\"]*)\"", tag)
    if c and "slide" in c.group(1).split():
        m = re.search(r"data-name=\"([^\"]*)\"", tag)
        names.append(m.group(1) if m else "")
print(names.index(sys.argv[2]) + 1 if sys.argv[2] in names else 0)' "$1" "$2")"
  if [ -z "$size" ] || [ "$n" -lt 1 ] || [ ! -x "$CHROME" ]; then
    echo "  NO NEW PICTURE of the frame \"$2\" for ${3##*/}: not found in ${1##*/}, or no Chrome. The old picture stays." >&2
    return 0
  fi
  abs="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
  url="file://$(python3 -I -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$abs")?slide=$n&play=0"
  png="$(mktemp -d)/still.png"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=9000 \
    --window-size="${size%x*},${size#*x}" \
    --user-data-dir="${TMPDIR:-/tmp}/tba-team-site-chrome" --screenshot="$png" "$url" >/dev/null 2>&1
  if [ -s "$png" ]; then jpg "$png" "$3" 640; else echo "  NO NEW PICTURE of the frame \"$2\": Chrome drew nothing. The old picture stays." >&2; fi
  rm -rf "$(dirname "$png")"
}

# frame <page.html> ...: put the site's bar round a copied page, so it leads back into the site (see tools/frame.py)
frame() { python3 -I tools/frame.py "$@"; }

echo "prototype"
mkdir -p prototype
rsync -a --delete --exclude '.DS_Store' "$PROTO/v2/" prototype/v2/
rsync -a --delete --exclude '.DS_Store' "$PROTO/assets/" prototype/assets/

echo "sky"
mkdir -p sky/media
cp "$SKY/dist/tba-sky-demo.html" sky/demo.html
cp "$SKY/dist/tba-sky.js" sky/tba-sky.js
for f in "$SKY"/out/samples/stills/*_1080x1920.png; do
  [ -f "$f" ] || continue
  n="$(basename "$f" _1080x1920.png)"                      # tba-sky_07_noon_1200
  jpg "$f" "sky/media/${n#tba-sky_}.jpg" 960
done
cp "$SKY/out/samples/tba-sky_story_day-loop_24s.mp4" sky/media/day-loop_story_24s.mp4
cp "$SKY/out/samples/tba-sky_post_dusk_10s.mp4" sky/media/dusk_post_10s.mp4
jpg "$SKY/out/checks/tba-sky_story_day-loop_24s_frame0000_decoded.png" sky/media/poster_day-loop.jpg 1280
jpg "$SKY/out/checks/tba-sky_post_dusk_10s_frame0000_decoded.png" sky/media/poster_dusk.jpg 1280

echo "content guide"
mkdir -p guide
cp "$GUIDE" guide/index.html
# the file is rebuilt while it is worked on: a copy caught halfway has no end
tail -c 300 guide/index.html | grep -q '</html>' || { echo "The guide was being written while it was copied. Run this again." >&2; exit 1; }
# Other people's pictures (the references from Are.na) are not copied to this site: a description and a link take
# their place. The link to the board itself becomes plain text, because its address names a person.
python3 -I tools/outside.py guide/index.html --figure gl-ref --where "Are.na" --unlink "/tba-shortlist" \
  --say "These are other people's work, kept here as references only. They are not to be posted or reused. Each picture links to its place on the board." \
        "These are other people's work, so this copy of the guide does not carry the pictures: each box says what the picture shows and links to it on Are.na. They are not to be posted or reused."
# a frame that still paints version 1's blue ink, such as a "Not" example, is left out of the copy (see tools/noblue.py)
python3 -I tools/noblue.py guide/index.html
python3 -I tools/distribute.py guide/index.html        # only the rules stay; stops here if the copy cannot be split
frame guide/index.html --band --width 1120px --pad 48px \
  --back ../ "All pieces" --label "Brand guidelines" --next ../templates/ "Templates"
# Has the guide lost a frame or a heading since the last commit? It is named here, to look at before pushing: the
# guide's own self-check only sees the frames that are there (see tools/lost.py).
git show HEAD:guide/index.html 2>/dev/null | python3 -I tools/lost.py guide/index.html || true
# The front page's card for the guide shows one frame of each type of content, in the guide's order. All three are
# drawn from the guide as marketing built it, in the view it opens on, so they cannot fall behind it.
still "$GUIDE" "whole frame, sky" img/guide-halftone.jpg
still "$GUIDE" "C, the mark" img/guide-overprint.jpg
still "$GUIDE" "manual, instruction plate" img/guide-manual.jpg
python3 -I tools/noblue.py img/guide-halftone.jpg img/guide-overprint.jpg img/guide-manual.jpg   # stops here if a picture shows the blue

# The templates and the recap. The first set followed version 1 and had its blue ball. If the pictures of the kit's
# templates show that blue again, nothing is copied from the kit and the old copies are removed.
shrunk=(guide)
if ! python3 -I tools/noblue.py "$KIT"/kit/templates/preview/*_contact-sheet.png; then
  echo "content kit: not copied. The pictures of the kit's templates show the blue ink of version 1." >&2
  rm -rf content-kit
else
  echo "content kit"
  mkdir -p content-kit/batches/2026-12_wrapped content-kit/sheets
  # The copy is for looking at: the kit's own tools (render.sh, new-batch.sh, render-video.cjs) stay in the kit.
  rsync -a --delete --exclude '.DS_Store' --exclude 'templates/preview/' --exclude '*.sh' --exclude '*.cjs' "$KIT/kit/" content-kit/kit/
  rsync -a --delete --exclude '.DS_Store' "$KIT/batches/2026-12_wrapped/work/" content-kit/batches/2026-12_wrapped/work/
  rm -rf content-kit/explorations
  for f in content-kit/kit/templates/*.html; do
    frame "$f" --back ../../../templates/ "Templates" --label "Template"
  done
  for f in content-kit/batches/2026-12_wrapped/work/*.html; do
    frame "$f" --back ../../../../templates/ "Templates" --label "2026 recap"
  done
  shrunk+=(content-kit)

  T="$KIT/kit/templates/preview"
  # The recap's latest round: the highest-numbered folder that holds the carousel's contact sheet. Round v1 followed
  # version 1 of the guide; the picture test for blue below would stop it. To show another round: RECAP_ROUND=v3 ./sync.sh
  B="$KIT/batches/2026-12_wrapped/exports/${RECAP_ROUND:-}"
  if [ -z "${RECAP_ROUND:-}" ]; then
    while IFS= read -r d; do
      ls "$d"/carousel/*_contact-sheet.png >/dev/null 2>&1 && B="$d"
    done < <(ls -d "$KIT"/batches/2026-12_wrapped/exports/v[0-9]* 2>/dev/null | sort -V)
  fi
  echo "  the recap's round: ${B##*/}"
  made="$(mktemp -d)"
  for t in carousel-4x5 square-1x1 story-9x16 event-card-16x9 event-detail-9x16 store-screenshot; do
    if [ -f "$T/${t}_contact-sheet.png" ] && [ ! "$KIT/kit/templates/$t.html" -nt "$T/${t}_contact-sheet.png" ]; then
      jpg "$T/${t}_contact-sheet.png" "content-kit/sheets/template_$t.jpg"
    elif sheet "$KIT/kit/templates/$t.html" "$made/$t.png"; then           # the kit's picture is missing, or older than the template
      echo "  the kit has no current picture of $t: made one here"
      jpg "$made/$t.png" "content-kit/sheets/template_$t.jpg"
    else
      echo "  NO PICTURE of the template $t: the kit has none and Chrome could not make one" >&2
      rm -f "content-kit/sheets/template_$t.jpg"
    fi
  done
  rm -rf "$made"
  rm -f content-kit/sheets/recap_*.jpg                                   # a piece this round does not hold leaves no old picture
  for f in "$B"/*/*_contact-sheet.png; do
    [ -f "$f" ] || continue
    n="$(basename "$(dirname "$f")")"                                    # carousel, covers, story
    jpg "$f" "content-kit/sheets/recap_$n.jpg"
  done
  for f in "$B"/single/*_receipt_*.png; do
    [ -f "$f" ] && jpg "$f" content-kit/sheets/recap_receipt.jpg 900
  done
  python3 -I tools/noblue.py content-kit/sheets/*.jpg   # stops here if a picture still shows the blue
fi

# The kit shows its frames small with zoom. Safari draws no text under 9 px when zoom made it that small, so on an
# iPhone the small labels come out too big and run off their frames. The copies zoom a frame only as far as its type
# allows and shrink it the rest of the way with a transform (see tools/scale.py).
echo "frames shown small"
python3 -I tools/scale.py "${shrunk[@]}"

# A picture of the prototype for the front page. Needs Chrome; skipped without it.
if [ -x "$CHROME" ]; then
  echo "prototype picture"
  mkdir -p img
  shot="$(mktemp -d)/prototype.png"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size=1200,900 --virtual-time-budget=5000 \
    --screenshot="$shot" "file://$PWD/prototype/v2/index.html" >/dev/null 2>&1 || true
  jpg "$shot" img/prototype-v2.jpg 1200
fi

# Ask search engines to stay away from the copied pages too. (The site's own pages carry the same line.)
echo "noindex"
copied=(prototype sky/demo.html guide)
[ -d content-kit ] && copied+=(content-kit)
find "${copied[@]}" -name '*.html' -print0 | while IFS= read -r -d '' f; do
  grep -qi 'name="robots"' "$f" || perl -0pi -e 's/(<head[^>]*>)/$1\n<meta name="robots" content="noindex, nofollow">/i' "$f"
done

touch .nojekyll

# Anyone with the link can open this site: look before pushing if a copy carries something that should stay private.
echo "check"
if grep -rIlE '/Users/[a-z]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(com|net|org|io|app)\b|claude\.ai/|wisprflow|figma\.com/|notion\.so/|are\.na/[a-z]+-[a-z]+/' \
     prototype sky "${copied[@]}" --include='*.html' --include='*.js' --include='*.css' 2>/dev/null; then
  echo "^ these copies carry a local path, an email address or a private link: look before pushing" >&2
fi
# The blue ink of version 1 must not come back. This finds it where it is painted in a frame's own style; a ball or a
# tag that takes it from a class does not show here, so look at the pages too.
if grep -rIlE 'style="[^"]*#1D4FD8' "${copied[@]}" --include='*.html' 2>/dev/null; then
  echo "^ these copies still paint the blue ink of version 1: do not push them" >&2
fi

echo "done: $(du -sh . | cut -f1) in $(find . -path ./.git -prune -o -type f -print | wc -l | tr -d ' ') files"
