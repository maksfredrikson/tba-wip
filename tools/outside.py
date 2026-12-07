"""Take other people's pictures out of a copied page.

A draft can show references: photographs and prints by other people, kept small inside the working file. Anyone with
the link can open this site, so those pictures are not copied to it. In place of each one goes a box that says what
the picture shows (its alt text) and links to where the picture is. Running it twice is safe.

Usage:
  python3 -I tools/outside.py PAGE.html --figure gl-ref [--where "Are.na"] [--unlink URL-PART ...] [--say OLD NEW ...]

  --figure  the class of the <figure> elements that hold other people's pictures
  --where   the name of the place the links lead to, for the line "See it on ..."
  --unlink  turn links whose address contains URL-PART into plain text (for an address that names a person)
  --say     replace a sentence that is no longer true once the pictures are gone

It stops with an error if a picture is left inside one of those figures, so nothing slips through when the page's
markup changes.
"""
import argparse
import html
import re
import sys

ap = argparse.ArgumentParser()
ap.add_argument('page')
ap.add_argument('--figure', required=True)
ap.add_argument('--where', default='')
ap.add_argument('--unlink', action='append', default=[])
ap.add_argument('--say', nargs=2, action='append', default=[], metavar=('OLD', 'NEW'))
a = ap.parse_args()

s = open(a.page, encoding='utf-8').read()
s = re.sub(r'\n?<!-- tba-outside -->.*?<!-- /tba-outside -->\n?', '', s, flags=re.S)

see = 'See it on %s' % html.escape(a.where) if a.where else 'See the picture'
IMG = re.compile(r'<img\b[^>]*>', re.I)
LINKED = re.compile(r'<a\b([^>]*)>\s*(<img\b[^>]*>)\s*</a>', re.I)


def alt(tag):
    m = re.search(r'\balt="([^"]*)"', tag, re.I)
    return m.group(1) if m else ''          # already escaped: it comes out of an attribute


def linked(m):
    attrs = re.sub(r'\s*\bclass="[^"]*"', '', m.group(1))
    return '<a class="tba-out"%s><span>%s</span><b>%s &rarr;</b></a>' % (attrs, alt(m.group(2)), see)


def loose(m):
    return '<span class="tba-out"><span>%s</span></span>' % alt(m.group(0))


count = [0]


def figure(m):
    body = LINKED.sub(linked, m.group(0))
    body = IMG.sub(loose, body)
    count[0] += body.count('class="tba-out"')
    return body


FIG = re.compile(r'<figure\b[^>]*\bclass="[^"]*\b%s\b[^"]*"[^>]*>.*?</figure>' % re.escape(a.figure), re.I | re.S)
s = FIG.sub(figure, s)

left = [m.group(0) for m in FIG.finditer(s) if re.search(r'<img\b|data:image|<picture\b|<canvas\b|background(-image)?\s*:', m.group(0), re.I)]
if left:
    raise SystemExit('%s: %d figure(s) of class %s still hold a picture' % (a.page, len(left), a.figure))
if not count[0]:
    print('  note: no figure of class %s in %s' % (a.figure, a.page), file=sys.stderr)

for part in a.unlink:
    s, n = re.subn(r'<a\b[^>]*\bhref="[^"]*%s[^"]*"[^>]*>(.*?)</a>' % re.escape(part), r'\1', s, flags=re.I | re.S)
    if re.search(re.escape(part), s, re.I):
        raise SystemExit('%s: "%s" is still in the page' % (a.page, part))

for old, new in a.say:
    if old in s:
        s = s.replace(old, new)
    elif new not in s:
        print('  note: this sentence is not in %s any more, look at the text near the references: %s' % (a.page, old), file=sys.stderr)

css = '''
.tba-out { box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; gap: 14px;
  width: 220px; min-height: 168px; padding: 12px 14px; border: 1px solid currentColor; color: inherit;
  font: inherit; font-size: 14px; line-height: 1.4; text-decoration: none; }
a.tba-out b { font-weight: 600; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
a.tba-out:hover b { text-decoration-thickness: 2px; }
'''
if count[0]:
    if not re.search(r'</head>', s, re.I):
        raise SystemExit('no head in ' + a.page)
    s = re.sub(r'</head>', lambda _: '<!-- tba-outside -->\n<style>' + css + '</style>\n<!-- /tba-outside -->\n</head>', s, count=1, flags=re.I)

open(a.page, 'w', encoding='utf-8').write(s)
print('  %d picture(s) by other people left out of %s' % (count[0], a.page))
