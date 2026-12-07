"""Put the site's frame round a page copied from a working folder, so it is a page of this site and not a loose file.

The frame is the dark bar at the top that leads back into the site and, when a next page is named, a closing bar at
the bottom. It is set like a label of the halftone draft: mono capitals in white on the app's black. It carries its own styles and does not depend on the page's stylesheet. Running it twice is safe.

Usage:
  python3 -I tools/frame.py PAGE.html --back ../ "All pieces" --label "04 · Brand guidelines"
        [--next ../templates/ "05 · Templates"] [--out OTHER.html] [--band] [--width 1120px] [--pad 48px]

  --band    for a document with no margin round its content: the bar runs from edge to edge, and its content lines up
            with a column of --width whose side padding grows to --pad.
            Without it the bar is a block of its own, which sits well inside a page that has its own padding.
  --out     write the framed page somewhere else and leave PAGE.html as it is.
"""
import argparse
import html
import re

ap = argparse.ArgumentParser()
ap.add_argument('page')
ap.add_argument('--back', nargs=2, metavar=('HREF', 'TEXT'), required=True)
ap.add_argument('--label', required=True)
ap.add_argument('--next', nargs=2, metavar=('HREF', 'TEXT'))
ap.add_argument('--out')
ap.add_argument('--band', action='store_true')
ap.add_argument('--width', default='1040px')
ap.add_argument('--pad', default='40px')
a = ap.parse_args()

esc = html.escape
s = open(a.page, encoding='utf-8').read()

# start clean: an earlier frame, and tags that only mean something where the page was first published
s = re.sub(r'\n?<!-- tba-frame -->.*?<!-- /tba-frame -->\n?', '', s, flags=re.S)
s = re.sub(r'[ \t]*<meta\s+name="claude:[^>]*>\n?', '', s)
if not re.search(r'name="robots"', s, re.I):
    s = re.sub(r'(<head[^>]*>)', r'\1\n<meta name="robots" content="noindex, nofollow">', s, count=1, flags=re.I)

MONO = '"IBM Plex Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace'
# The bar is set like a label of the halftone draft: mono capitals, pure white on the app's black, no second colour.
css = '''
#tba-bar, #tba-foot { all: initial; display: block; box-sizing: border-box; flex: 0 0 100%%; order: -99; width: 100%%; grid-column: 1 / -1;
  background: #1A1E23; color: #fff; font: 400 13px/1.4 %(mono)s; letter-spacing: .04em; text-transform: uppercase; -webkit-font-smoothing: antialiased; }
#tba-foot { order: 99; }
#tba-bar > div, #tba-foot > div { box-sizing: border-box; max-width: %(width)s; margin: 0 auto; padding: 0 clamp(16px, 4vw, %(pad)s); min-height: 56px;
  display: flex; align-items: center; justify-content: space-between; gap: 0 20px; flex-wrap: wrap; }
#tba-bar.block { margin-bottom: 16px; }
#tba-bar.block > div, #tba-foot.block > div { max-width: none; padding: 0 18px; }
#tba-bar a, #tba-foot a { color: #fff; font: inherit; letter-spacing: inherit; text-transform: inherit; text-decoration: none; display: inline-flex; align-items: center; min-height: 44px; }
#tba-bar a:hover, #tba-foot a:hover { text-decoration: underline; text-underline-offset: 3px; }
#tba-bar a:focus-visible, #tba-foot a:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
#tba-bar span { color: #fff; font: inherit; letter-spacing: inherit; text-transform: inherit; }
html.single #tba-bar, html.sheet #tba-bar, html.single #tba-foot, html.sheet #tba-foot { display: none; }
@media print { #tba-bar, #tba-foot { display: none; } }
''' % {'mono': MONO, 'width': a.width, 'pad': a.pad}

head = '<!-- tba-frame -->\n'
if 'family=IBM+Plex+Mono' not in s:
    head += '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono&display=swap">\n'
head += '<style>' + css + '</style>\n<!-- /tba-frame -->\n'

cls = '' if a.band else ' class="block"'
label = esc(re.sub(r'\s*·\s*', ' / ', a.label.strip()))           # "04 · Brand guidelines" is shown as "04 / Brand guidelines"
bar = '\n<!-- tba-frame -->\n<div id="tba-bar"%s><div><a href="%s">&larr; %s</a><span>%s</span></div></div>\n<!-- /tba-frame -->\n' % (
    cls, esc(a.back[0], quote=True), esc(a.back[1]), label)
foot = ''
if a.next:
    foot = '<!-- tba-frame -->\n<div id="tba-foot"%s><div><a href="%s">&larr; %s</a><a href="%s">Next: %s &rarr;</a></div></div>\n<!-- /tba-frame -->\n' % (
        cls, esc(a.back[0], quote=True), esc(a.back[1]), esc(a.next[0], quote=True), esc(a.next[1]))

# The real end of the head is the one the body follows. A one-file page carries its styles and scripts inside, and
# the words <body> or </head> can turn up in a comment there: the bar must not land in one of those.
edge = re.search(r'</head>\s*(?:<!--.*?-->\s*)*(<body[^>]*>)', s, flags=re.I | re.S)
if not edge or not re.search(r'</body>', s, re.I):
    raise SystemExit('no head or body in ' + a.page)
s = s[:edge.start()] + head + s[edge.start():edge.end(1)] + bar + s[edge.end(1):]
if foot:
    i = s.lower().rindex('</body>')
    s = s[:i] + foot + s[i:]

open(a.out or a.page, 'w', encoding='utf-8').write(s)
