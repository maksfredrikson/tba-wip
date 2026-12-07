"""Shrink frames so that Safari draws them right.

The content kit shows its frames small by putting `zoom` on them: 0.5 in a working file, 0.3 and less in the draft of
the guide. Safari does not draw text smaller than 9 px when zoom is what made it that small. So in Safari, and on
every iPhone, the small labels of a shrunken frame come out too big for the frame: they run off its edge, and in the
smallest frames they are more than twice their size. Chrome's floor is lower, which is why the pages look right there.

A transform shrinks a frame as a picture, so the text keeps its place in every browser. But Safari keeps a frame that
is shrunk by a transform in memory at its full size, 1080 px wide and three times that on an iPhone: about 50 MB a
frame, 700 MB for a screen of them, against 1 to 4 MB with zoom. So the copies on this site use both:

  zoom         as far as the type allows. The smallest type in a frame is SMALLEST px, so zoom may go down to
               9 / SMALLEST before Safari enlarges anything.
  a transform  for the rest.

A zoom that is not below that limit is left as it is. A smaller one is changed, in the copies on this site:

  in styles    `zoom: 0.148` becomes
               `--tba-t: 0.36177; zoom: 0.4091; transform: scale(0.36177); transform-origin: 0 0; text-size-adjust: 100%`
               (the last one keeps an iPhone from enlarging text in a box that is wider than its screen)
  in scripts   `getComputedStyle(x).zoom` gives the zoom times the transform, so a script that asks how small its
               frame is still gets the answer
  in pages     a short script, tools/scale.js, is added at the top of the head. A transform does not change the room
               an element takes on the page: the script gives every frame shrunk by one the margins that make it
               take the room of its small size.

Only frames are given their room back: elements with the class "slide", which have a width of their own and no
margins. If a style sheet shrinks anything else below the limit, this stops and says so.

Usage:
  python3 -I tools/scale.py FOLDER-OR-FILE ...      every .css, .js and .html in the folders, and the files named

Give it everything in one go: the check above looks at all the pages together. Run it on fresh copies, as sync.sh
does; running it twice is safe. The sources are never touched. If the kit itself stops using zoom one day, this finds
nothing to change.
"""
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RUNTIME = open(os.path.join(HERE, 'scale.js'), encoding='utf-8').read().strip()

FLOOR = 9.0         # Safari's smallest text size, in px, for text that zoom has shrunk
SMALLEST = 22.0     # the smallest type in the kit's frames, in px (the labels of the type panels). Smaller type, if a
                    # frame ever has any, is drawn at 9 px in Safari once its frame is shrunk below 9 / its size.
LIMIT = math.ceil(FLOOR / SMALLEST * 10000) / 10000     # 0.4091: zoom may go this far and no further

NUM = r'[0-9]*\.?[0-9]+'
DECL = re.compile(r'(?<![\w-])zoom\s*:\s*(' + NUM + r')\s*(?=[;}])')
MADE = re.compile(r'--tba-t\s*:')
LEFT = re.compile(r'(?<![\w-])zoom\s*:')
ASK = re.compile(r'getComputedStyle\(\s*([\w$.]+)\s*\)\.zoom\b')
SETS = re.compile(r'''\.style\.zoom\b|style\[\s*['"]zoom['"]\s*\]|setProperty\(\s*['"]zoom['"]''')
COMMENT = re.compile(r'/\*.*?\*/', re.S)
BLOCK = re.compile(r'\n?<!-- tba-scale -->.*?<!-- /tba-scale -->', re.S)
PART = re.compile(r'(<script\b[^>]*>)(.*?)(</script>)|(<style\b[^>]*>)(.*?)(</style>)|<!--.*?-->', re.S | re.I)

rules = []      # (file, selector) of every rule that shrinks something with a transform
pages = []      # the text of every page, for the check at the end
count = {'rules': 0, 'kept': 0, 'asks': 0, 'pages': 0, 'changed': 0}


def blank(text):
    """The text with its comments turned into spaces, so that places in it stay where they are."""
    return COMMENT.sub(lambda m: re.sub(r'[^\n]', ' ', m.group(0)), text)


def number(x):
    return ('%.5f' % x).rstrip('0').rstrip('.')


def css(text, where):
    parts = re.split(r'(/\*.*?\*/)', text, flags=re.S)             # comments are left as they are
    made = [0]

    def shrink(m):
        z = float(m.group(1))
        if z >= LIMIT:                                             # Safari draws the type at its size: nothing to do
            return m.group(0)
        made[0] += 1
        t = number(z / LIMIT)
        return ('--tba-t: %s; zoom: %s; transform: scale(%s); transform-origin: 0 0; '
                '-webkit-text-size-adjust: 100%%; text-size-adjust: 100%%' % (t, number(LIMIT), t))

    for i in range(0, len(parts), 2):
        parts[i] = DECL.sub(shrink, parts[i])
    out = ''.join(parts)
    plain = blank(out)
    count['kept'] += len(DECL.findall(plain)) - len(MADE.findall(plain))
    left = LEFT.search(DECL.sub(lambda m: ' ' * len(m.group(0)), plain))
    if left:
        raise SystemExit('%s: a zoom this tool does not understand: %s' % (where, plain[left.start():left.start() + 60].split('\n')[0]))
    for m in MADE.finditer(plain):                                  # the selector of the rule each one stands in
        depth, i = 0, m.start() - 1
        while i >= 0 and not (plain[i] == '{' and depth == 0):
            depth += (plain[i] == '}') - (plain[i] == '{')
            i -= 1
        j = i - 1
        while j >= 0 and plain[j] not in '{};':
            j -= 1
        rules.append((where, ' '.join(plain[j + 1:max(i, 0)].split())))
    return out, made[0]


def js(text, where):
    out, n = ASK.subn(lambda m: "((parseFloat(getComputedStyle(%s)['zoom']) || 1) * (parseFloat(getComputedStyle(%s).getPropertyValue('--tba-t')) || 1))"
                      % (m.group(1), m.group(1)), text)
    sets = SETS.search(out)
    if sets:
        raise SystemExit('%s: a script sets zoom itself, which this tool does not change: %s' % (where, out[max(0, sets.start() - 40):sets.end() + 40].split('\n')[0]))
    return out, n


def page(text, where):
    text = BLOCK.sub('', text)
    made = [0, 0]

    def part(m):
        if m.group(1) is not None:                                  # a script written into the page
            body, n = js(m.group(2), where)
            made[1] += n
            return m.group(1) + body + m.group(3)
        if m.group(4) is not None:                                  # a style sheet written into the page
            body, n = css(m.group(5), where)
            made[0] += n
            return m.group(4) + body + m.group(6)
        return m.group(0)                                           # a comment

    # One pass, so that the word <style> inside a script, or a script inside a comment, is not taken for the real thing.
    text = PART.sub(part, text)
    head = None
    for m in re.finditer(r'<!--.*?-->|<head\b[^>]*>', text, flags=re.S | re.I):    # the first head tag that is not in a comment
        if not m.group(0).startswith('<!--'):
            head = m
            break
    if not head:
        raise SystemExit('%s: no head in this page' % where)
    at = head.end()
    charset = re.compile(r'\s*(?:<meta\b[^>]*>\s*){0,3}?<meta\b[^>]*\bcharset\b[^>]*>', re.I).match(text, at)
    if charset:                                                     # the page says how it is written before anything else
        at = charset.end()
    text = text[:at] + '\n<!-- tba-scale -->\n<script>\n' + RUNTIME + '\n</script>\n<!-- /tba-scale -->' + text[at:]
    pages.append(text)
    return text, made[0], made[1]


def files(args):
    for a in args:
        if os.path.isdir(a):
            for top, dirs, names in os.walk(a):
                dirs[:] = sorted(d for d in dirs if not d.startswith('.'))
                for n in sorted(names):
                    if n.rsplit('.', 1)[-1].lower() in ('css', 'js', 'html', 'htm') and not n.startswith('.'):
                        yield os.path.join(top, n)
        elif os.path.isfile(a):
            yield a
        else:
            raise SystemExit('%s: not found' % a)


if len(sys.argv) < 2:
    raise SystemExit(__doc__)
for path in files(sys.argv[1:]):
    s = open(path, encoding='utf-8').read()
    kind = path.rsplit('.', 1)[-1].lower()
    if kind == 'css':
        out, a = css(s, path)
        b = 0
    elif kind == 'js':
        out, b = js(s, path)
        a = 0
    elif kind in ('html', 'htm'):
        out, a, b = page(s, path)
        count['pages'] += 1
    else:
        raise SystemExit('%s: not a style sheet, a script or a page' % path)
    count['rules'] += a
    count['asks'] += b
    if out != s:
        count['changed'] += 1
        open(path, 'w', encoding='utf-8').write(out)

# Only frames get their room back. Every rule that shrinks something with a transform must be about a frame: its
# selector ends in .slide, or in a class that every page gives to frames only.
classes = []
for text in pages:
    classes += [set(v.split()) for v in re.findall(r'''\bclass\s*=\s*["']([^"']*)["']''', text)]
wrong, unsure = [], []
for where, selector in sorted(set(rules)):
    for one in selector.split(','):
        last = re.split(r'[\s>+~]+', one.strip())[-1]
        names = set(re.findall(r'\.([\w-]+)', last))
        if 'slide' in names:
            continue
        uses = [c for c in classes if names and names <= c]
        if not names or not uses:
            unsure.append('%s: %s' % (where, one.strip()))
        elif any('slide' not in c for c in uses):
            wrong.append('%s: %s' % (where, one.strip()))
if wrong:
    raise SystemExit('These rules shrink something that is not a frame (an element with the class "slide"):\n  ' + '\n  '.join(wrong) +
                     '\nOn this site a shrunken element only gets its room back if it is a frame (tools/scale.js), so the page would be laid'
                     '\nout wrong. Teach tools/scale.js about it, or leave that page out, before this is published.')
for u in unsure:
    print('  could not check that this rule is about frames only, look at the page: ' + u, file=sys.stderr)
print('  %d zoom rule(s) shared between zoom and a transform, %d left as they are, %d script line(s) pointed at them, %d page(s) carry the script, %d file(s) changed'
      % (count['rules'], count['kept'], count['asks'], count['pages'], count['changed']))
