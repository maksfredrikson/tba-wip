#!/usr/bin/env python3
"""Keep only the rules in the site's copy of the guide. What is not a rule lives on another page of the site.

Usage: distribute.py guide/index.html

Maksim, 8 Dec 2026: the backgrounds and samples of the sky go on the sky gradient page, the templates on the
templates page, only guides stay in the guideline, and the samples of images go to the bottom, above the good and
bad examples. This makes the copy match, whatever the source holds:

  out, to the sky page (sky/index.html, written by hand)
      "Sky: 13 moments of one day"            the swatches and the table of what type each sky can carry
      "How this connects to the sky model"    the table that compares the guide's skies with the model
  out, to the templates page (templates/index.html, written by hand)
      "C on the templates ..."                frames of the kit's templates; the page shows the templates themselves
      "Making a piece"                        the route, which that page tells as "How a piece gets made"
  moved
      "The store and the app"                 up, to the end of the rules
      "Photographs"                           down, to sit right above "Good and not"

Then it numbers the sections again in their new order and rewrites every "section NN" in the text to match.
A block that is not there is left alone: the source may have moved it already. At the end it checks the result,
and ends with an error if the copy is not as described, so that sync.sh stops: look at the page and at this file.

Three smaller things, so the copy agrees with the site round it:
  - where the text names "the sky gradient page" or "the templates page", the words become a link to that page;
  - the site shows this guide as version 2, the one guide (Maksim, 7 and 8 Dec 2026: "the templates must consume
    the guideline", "It should be more definitive"). The source still opens with "Draft, not approved" and
    "Version 1 stays the guide in force until all three agree". The copy opens with "Version 2, set by Maksim" and
    keeps the sentence that Sergey and Eddie have not seen it;
  - the guide's script measures a few figures as the page loads (the size a number was fitted to, a contrast) at
    the end of the function that used to draw the skies. With the skies gone, the source leaves that function at
    its first line, and the figures stay as dashes ("sets at – px"). The copy leaves it early only when the sky
    colours themselves are missing, so the figures are filled in again.

The source is never changed.
"""
import re
import sys

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'}
TAG = re.compile(r'<!--.*?-->|<(/?)([a-zA-Z][\w:-]*)((?:\s+[^\s"\'>/=]+(?:\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s"\'>]+))?)*)\s*(/?)>', re.S)

SKY_NOTE = ('<p class="gl-small">The 13 skies, and what type each one can carry, are on '
            '<a href="../sky/#moments">the sky gradient page</a>.</p>\n\n      ')
TEMPLATE_NOTE = ('<div class="gl-only"><p class="gl-small">Overprint on the kit\'s templates is on '
                 '<a href="../templates/">the templates page</a>.</p></div>\n    ')
WHICH_SKIES = ('Section 03 shows which skies do.',
               '<a href="../sky/#moments">The sky gradient page</a> shows which skies do.')

# a reference the text makes by what the section is, so it can be checked: (pattern with the number in group 2, section)
NAMED = [(r'(Section )(\d\d)(, a proposal)', 'motion')]
# pages of the site the text names in plain words
PAGES = [('the sky gradient page', '../sky/#moments'), ('the templates page', '../templates/')]
# how the copy states its standing: (as the source has it, as the copy has it)
STANDING = [('<b>Draft, not approved.</b>', '<b>Version 2, set by Maksim.</b>'),
            (' Version 1 stays the guide in force until all three agree.', ''),
            ('<span class="gl-lb">Version 2, draft / halftone</span>', '<span class="gl-lb">Version 2 / halftone</span>'),
            ('<title>TBA Content Guideline: halftone draft</title>', '<title>TBA Content Guideline</title>')]

# a line of the guide's script that stops it from filling in its measured figures: (as the source has it, as the copy has it)
SCRIPT = [('if (!G || !box || !body) return;', 'if (!G) return;')]

# the order of the sections that are moved: these two go right before "Good and not", in this order
BEFORE_EXAMPLES = ['store', 'photographs']
GONE = ['making']


def element_end(page, start):
    """The index just past the element that starts at `start`."""
    depth, pos = 0, start
    while True:
        m = TAG.search(page, pos)
        if not m:
            raise ValueError('no end for the element at %d' % start)
        pos = m.end()
        if m.group(0).startswith('<!--'):
            continue
        close, name, single = m.group(1), m.group(2).lower(), m.group(4)
        if not close and name in ('script', 'style'):
            pos = page.index('>', page.index('</' + name, pos)) + 1
        elif close:
            depth -= 1
        elif name not in VOID and not single:
            depth += 1
        if depth <= 0:
            return pos


def heading(page, level, words):
    """Where a heading of this level whose text starts with these words begins, or -1."""
    for m in re.finditer(r'<h%d\b[^>]*>(.*?)</h%d>' % (level, level), page, re.S):
        if re.sub(r'<[^>]+>', '', m.group(1)).strip().startswith(words):
            return m.start()
    return -1


def run_end(page, start, stop):
    """From the element at `start`, the index after its last following sibling, stopping before a sibling whose
    opening tag matches `stop` or at the end of the parent."""
    pos = element_end(page, start)
    while True:
        m = re.compile(r'\s*(?:<!--.*?-->\s*)*', re.S).match(page, pos)
        nxt = m.end()
        if page.startswith('</', nxt) or (stop and re.match(stop, page[nxt:nxt + 200])):
            return pos
        pos = element_end(page, nxt)


def sections(page):
    """Every numbered section in order: (id, start including its comment line, end, number as printed)."""
    out = []
    for m in re.finditer(r'(?:<!-- =+ [^>]*? =+ -->\s*)?<section class="gl-sec" id="([\w-]+)">', page):
        at = page.index('<section', m.start())
        end = element_end(page, at)
        n = re.search(r'<div class="gl-sechead">\s*<span class="gl-lb">(\d\d)</span>', page[at:end])
        out.append((m.group(1), m.start(), end, n.group(1) if n else None))
    return out


def distribute(page):
    did = []

    # --- out: the skies and their table, to the sky page
    at = heading(page, 3, 'Sky: 13 moments of one day')
    if at != -1:
        page = page[:at] + SKY_NOTE + page[run_end(page, at, r'<h3\b'):].lstrip()
        did.append('the skies and their table are out')
    at = heading(page, 3, 'How this connects to the sky model')
    if at != -1:
        page = page[:at].rstrip() + '\n      ' + page[run_end(page, at, r'<h3\b'):].lstrip()
        did.append('"How this connects to the sky model" is out')
    if WHICH_SKIES[0] in page:
        page = page.replace(WHICH_SKIES[0], WHICH_SKIES[1])

    # --- out: frames of the templates, to the templates page
    at = heading(page, 4, 'C on the templates')
    if at != -1:
        box = page.rfind('<div class="gl-only">', 0, at)
        if box == -1 or page[box + len('<div class="gl-only">'):at].strip():
            raise SystemExit('distribute.py: the block "C on the templates" is not laid out as expected')
        end = element_end(page, box)
        nxt = re.compile(r'\s*').match(page, end).end()
        if page.startswith('<div class="gl-frames', nxt):
            end = element_end(page, nxt)
        page = page[:box] + TEMPLATE_NOTE + page[end:].lstrip()
        did.append('the template frames are out')

    # --- the order of the sections
    secs = sections(page)
    if not secs:
        raise SystemExit('distribute.py: no numbered sections found in the guide')
    head, tail = page[:secs[0][1]], page[secs[-1][2]:]
    text = {s[0]: page[s[1]:s[2]] for s in secs}
    gaps = {s[0]: page[s[2]:(secs[i + 1][1] if i + 1 < len(secs) else s[2])] for i, s in enumerate(secs)}
    old = {s[0]: s[3] for s in secs}
    order = [s[0] for s in secs if s[0] not in GONE]
    if 'examples' in order:
        movers = [k for k in BEFORE_EXAMPLES if k in order]
        order = [k for k in order if k not in movers]
        at = order.index('examples')
        order[at:at] = movers
    if [s[0] for s in secs if s[0] in GONE]:
        did.append('"Making a piece" is out')
    if order != [s[0] for s in secs if s[0] not in GONE]:
        did.append('the sections are in the order ' + ', '.join(order))

    # --- numbers: the heads, the comments above them, and "section NN" in the text
    new = {k: '%02d' % (i + 1) for i, k in enumerate(order)}
    change = {old[k]: new[k] for k in order if old[k] and old[k] != new[k]}
    for k in order:
        if old[k]:
            text[k] = re.sub(r'^(<!-- =+ )%s( )' % old[k], r'\g<1>%s\g<2>' % new[k], text[k], count=1)
            text[k] = re.sub(r'(<div class="gl-sechead">\s*<span class="gl-lb">)%s(</span>)' % old[k], r'\g<1>%s\g<2>' % new[k], text[k], count=1)
    page = head + ''.join(text[k] + (gaps[k] if gaps[k].strip() == '' else '\n\n') for k in order).rstrip() + '\n' + tail
    dead = {old[k] for k in GONE if k in old and old[k]}

    def renumber(m):
        nums = re.split(r'(\d\d)', m.group(2))
        for n in nums[1::2]:
            if n in dead:
                raise SystemExit('distribute.py: the text points to section %s, which is no longer in the guide: "%s"' % (n, m.group(0)))
        return m.group(1) + ''.join(change.get(p, p) if i % 2 else p for i, p in enumerate(nums))

    cut = page.index('<script', page.index('<nav class="gl-nav"'))      # the text of the page; the scripts after it only carry comments
    text_, rest = re.sub(r'\b([Ss]ections?\s+)(\d\d(?:\s*(?:,|and|to)\s*\d\d)*)', renumber, page[:cut]), page[cut:]
    if change:
        did.append('numbered again: ' + ', '.join('%s to %s' % kv for kv in sorted(change.items())))
    for pattern, key in NAMED:                                          # a number the source got wrong
        if key in new:
            fixed = re.sub(pattern, lambda m: m.group(1) + new[key] + m.group(3), text_)
            if fixed != text_:
                did.append('a reference to %s now says section %s' % (key, new[key]))
                text_ = fixed

    # --- the pages the text names become links
    for words, href in PAGES:
        linked = re.sub(r'(?<!>)\b(%s)\b(?!</a>)' % re.escape(words), r'<a href="%s">\1</a>' % href, text_)
        linked = re.sub(r'(?<!>)\b(%s)\b(?!</a>)' % re.escape(words.capitalize()), r'<a href="%s">\1</a>' % href, linked)
        if linked != text_:
            did.append('"%s" is a link' % words)
            text_ = linked

    # --- what the copy says of its standing
    stated = text_
    for a, b in STANDING:
        stated = stated.replace(a, b)
    if stated != text_:
        did.append('it opens as version 2')
        text_ = stated
    page = text_ + rest

    # --- the figures the guide's script measures
    for a, b in SCRIPT:
        if a in page:
            page = page.replace(a, b)
            did.append('the measured figures are filled in again')

    # --- the list of sections at the top, in the same order
    nav = re.search(r'(<nav class="gl-nav"[^>]*>\s*)(.*?)(\s*</nav>)', page, re.S)
    if nav:
        links = re.findall(r'<a href="#([\w-]+)">.*?</a>', nav.group(2), re.S)
        whole = dict(zip(links, re.findall(r'<a href="#[\w-]+">.*?</a>', nav.group(2), re.S)))
        kept = [whole[k] for k in order if k in whole] + [whole[k] for k in links if k not in order and k not in GONE]
        page = page[:nav.start()] + nav.group(1) + ''.join(kept) + nav.group(3) + page[nav.end():]
    return page, did, order


def check(page, order):
    """What must hold in the copy. A list of faults, empty when all is well."""
    faults = []
    for what, sign in (('the sky swatches', 'id="gl-skies"'), ('the table of skies', 'id="gl-sky-rows"'), ('the section Making a piece', 'id="making"')):
        if sign in page:
            faults.append(what + ' is still in the guide')
    for level, words in ((3, 'Sky: 13 moments'), (3, 'How this connects to the sky model'), (4, 'C on the templates'), (3, 'C on the templates')):
        if heading(page, level, words) != -1:
            faults.append('the block "%s" is still in the guide' % words)
    now = [s[0] for s in sections(page)]
    if now != order:
        faults.append('the sections are in the order %s' % ', '.join(now))
    if 'photographs' in now and 'examples' in now and now.index('photographs') + 1 != now.index('examples'):
        faults.append('Photographs is not right above Good and not')
    numbers = [s[3] for s in sections(page)]
    if numbers != ['%02d' % (i + 1) for i in range(len(numbers))]:
        faults.append('the sections are numbered %s' % ' '.join(str(n) for n in numbers))
    nav = re.search(r'<nav class="gl-nav"[^>]*>(.*?)</nav>', page, re.S)
    for link in re.findall(r'<a href="#([\w-]+)"', nav.group(1) if nav else ''):
        if link not in now:
            faults.append('the list of sections links to #%s, which is not there' % link)
    return faults


for path in sys.argv[1:]:
    with open(path, encoding='utf-8') as f:
        before = f.read()
    after, did, order = distribute(before)
    faults = check(after, order)
    if faults:
        for fault in faults:
            print('  NOT DISTRIBUTED in %s: %s' % (path, fault), file=sys.stderr)
        sys.exit(2)
    if after != before:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(after)
    print('  %s: %s' % (path, '; '.join(did) if did else 'already holds only the rules, in order'))
