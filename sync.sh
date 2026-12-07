#!/bin/bash
# Refresh the snapshots this site shows.
#
# The work lives in three places on Maksim's Mac. This script copies what the site needs from them:
#   og/prototype-home   -> prototype/     the V2 clickable and its pictures
#   og/sky-gradient     -> sky/           the demo, the library, sample stills and videos
#   TBA/ASO/ContentKit  -> guide/         the content guide, with the site's bar put round it
#                       -> content-kit/   the kit and its templates, the recap working files, the explorations
#
# It never changes the sources. Pages written by hand are not touched: index.html, site.css, sky/index.html and
# templates/index.html. The strategy is not on the site: it is a page in Notion, and index.html links to it.
#
# Usage: ./sync.sh     then look at the result, commit and push.

set -euo pipefail
cd "$(dirname "$0")"

OG="${OG:-$HOME/Git/tba/og}"
KIT="${KIT:-$HOME/Library/Mobile Documents/com~apple~CloudDocs/TBA/ASO/ContentKit}"
SKY="$OG/sky-gradient"
PROTO="$OG/prototype-home"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"

# Explorations shown on the site. One still being worked on stays out until it is added here and to templates/index.html.
EXPLORATIONS="2026-12_fluid-gradient 2026-12_type-on-gradient"

# The halftone draft of the guide is an exploration too, but it is one file and it is shown beside the guide, at
# guide-halftone/. It is copied as it stands when this runs. It is a draft: the guide in force is guide/.
HALFTONE="$KIT/explorations/2026-12_halftone-guideline/content-guideline_halftone.html"

for d in "$PROTO/v2" "$SKY/dist" "$KIT/kit" "$KIT/guide"; do
  [ -d "$d" ] || { echo "Missing source folder: $d" >&2; exit 1; }
done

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
rsync -a --delete --exclude '.DS_Store' --exclude 'index.html' "$KIT/guide/" guide/
frame guide/guide.html --out guide/index.html --band --width 1120px --pad 48px \
  --back ../ "All pieces" --label "04 / Brand guidelines" --next ../templates/ "05 / Templates"
rm guide/guide.html

echo "halftone draft of the guide"
if [ -f "$HALFTONE" ]; then
  mkdir -p guide-halftone
  cp "$HALFTONE" guide-halftone/index.html
  # the file is rebuilt while it is worked on: a copy caught halfway has no end
  tail -c 300 guide-halftone/index.html | grep -q '</html>' || { echo "The halftone draft was being written while it was copied. Run this again." >&2; exit 1; }
  # Other people's pictures (the references from Are.na) are not copied to this site: a description and a link take
  # their place. The link to the board itself becomes plain text, because its address names a person.
  python3 -I tools/outside.py guide-halftone/index.html --figure gl-ref --where "Are.na" --unlink "/tba-shortlist" \
    --say "These are other people's work, kept here as references only. They are not to be posted or reused. Each picture links to its place on the board." \
          "These are other people's work, so this copy of the draft does not carry the pictures: each box says what the picture shows and links to it on Are.na. They are not to be posted or reused."
  frame guide-halftone/index.html --band --width 1120px --pad 48px \
    --back ../ "All pieces" --label "04 / Brand guidelines" --next ../templates/ "05 / Templates"
else
  echo "  skipped, not found: ${HALFTONE##*/}" >&2
fi

echo "content kit"
mkdir -p content-kit/batches/2026-12_wrapped content-kit/sheets content-kit/explorations
rsync -a --delete --exclude '.DS_Store' --exclude 'templates/preview/' --exclude '*.sh' "$KIT/kit/" content-kit/kit/
rsync -a --delete --exclude '.DS_Store' "$KIT/batches/2026-12_wrapped/work/" content-kit/batches/2026-12_wrapped/work/
for e in $EXPLORATIONS; do
  rsync -a --delete --exclude '.DS_Store' --exclude 'stills/' --exclude '*.md' "$KIT/explorations/$e/" "content-kit/explorations/$e/"
done
for d in content-kit/explorations/*/; do          # drop copies of explorations that are no longer listed
  case " $EXPLORATIONS " in *" $(basename "$d") "*) ;; *) rm -rf "$d" ;; esac
done
for f in content-kit/kit/templates/*.html; do
  frame "$f" --back ../../../templates/ "Templates" --label "05 / Templates"
done
for f in content-kit/batches/2026-12_wrapped/work/*.html; do
  frame "$f" --back ../../../../templates/ "Templates" --label "05 / Templates"
done
for e in $EXPLORATIONS; do
  for f in content-kit/explorations/"$e"/*.html; do
    frame "$f" --back ../../../templates/ "Templates" --label "05 / Templates"
  done
done

# The kit shows its frames small with zoom. Safari draws no text under 9 px when zoom made it that small, so on an
# iPhone the small labels come out too big and run off their frames. The copies zoom a frame only as far as its type
# allows and shrink it the rest of the way with a transform (see tools/scale.py).
echo "frames shown small"
shrunk=(content-kit)
[ -f guide-halftone/index.html ] && shrunk+=(guide-halftone)
python3 -I tools/scale.py "${shrunk[@]}"

T="$KIT/kit/templates/preview"
B="$KIT/batches/2026-12_wrapped/exports/v1"
E="$KIT/explorations"
for t in carousel-4x5 square-1x1 story-9x16 event-card-16x9 event-detail-9x16 store-screenshot; do
  jpg "$T/${t}_contact-sheet.png" "content-kit/sheets/template_$t.jpg"
done
jpg "$B/carousel/wrapped-2026_carousel_v1_contact-sheet.png" content-kit/sheets/recap_carousel.jpg
jpg "$B/covers/wrapped-2026_cover_v1_contact-sheet.png" content-kit/sheets/recap_covers.jpg
jpg "$B/story/wrapped-2026_story_v1_contact-sheet.png" content-kit/sheets/recap_story.jpg
jpg "$B/single/wrapped-2026_receipt_v1.png" content-kit/sheets/recap_receipt.jpg 900
jpg "$E/2026-12_fluid-gradient/stills/fluid_contact-sheet_as-designed_t4.png" content-kit/sheets/fluid_as-designed.jpg
jpg "$E/2026-12_fluid-gradient/stills/fluid_contact-sheet_ink-steps_t4.png" content-kit/sheets/fluid_ink-steps.jpg
jpg "$E/2026-12_type-on-gradient/stills/type_contact-sheet.png" content-kit/sheets/type_frames.jpg
jpg "$E/2026-12_type-on-gradient/stills/overlay_contact-sheet.png" content-kit/sheets/type_black-white.jpg
jpg "$E/2026-12_type-on-gradient/stills/type_motion_score-two-breaths.png" content-kit/sheets/type_motion.jpg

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
find prototype sky/demo.html guide guide-halftone content-kit -name '*.html' -print0 | while IFS= read -r -d '' f; do
  grep -qi 'name="robots"' "$f" || perl -0pi -e 's/(<head[^>]*>)/$1\n<meta name="robots" content="noindex, nofollow">/i' "$f"
done

touch .nojekyll

# Anyone with the link can open this site: look before pushing if a copy carries something that should stay private.
echo "check"
if grep -rIlE '/Users/[a-z]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(com|net|org|io|app)\b|claude\.ai/|wisprflow|figma\.com/|notion\.so/|are\.na/[a-z]+-[a-z]+/' \
     prototype sky guide guide-halftone content-kit --include='*.html' --include='*.js' --include='*.css' 2>/dev/null; then
  echo "^ these copies carry a local path, an email address or a private link: look before pushing" >&2
fi

echo "done: $(du -sh . | cut -f1) in $(find . -path ./.git -prune -o -type f -print | wc -l | tr -d ' ') files"
