#!/usr/bin/env python3
"""Keep the blue ink of version 1 out of a copied page.

Usage: noblue.py PAGE.html ... PICTURE.jpg ...

The site does not show the blue ink of version 1 of the guide (#1D4FD8): not as a ball, not as a tag, not in a
picture of the old look. From a page, this leaves out of the copy:
  - a frame, <section class="slide ...">, that paints the ink in an inline style (a "Not" example, say), together
    with the note that follows it (<aside class="gl-note">);
  - a block that shows version 1 for comparison: a heading, a grid of pictures with a caption that starts
    "Version 1", and the small note under it.
Then it looks at every picture the page still carries, and at every picture file named (a contact sheet, say). If
more than 0.2% of one is that blue, it says so and ends with an error, so that sync.sh stops too: look at the
picture and decide what to leave out. A flat blue ball on a contact sheet is 0.5% of it or more; the skies of the
sky model measure 0.

The source is never changed. Needs sips (macOS) for the look at the pictures.
"""
import base64
import os
import re
import struct
import subprocess
import sys
import tempfile

INK_INLINE = re.compile(r'style="[^"]*#1D4FD8', re.I)
FRAME = re.compile(r'<section class="slide\b[^>]*>.*?</section>\s*(?:<aside class="gl-note[^"]*">.*?</aside>\s*)?', re.S)
COMPARE = re.compile(r'<h3>[^<]*</h3>\s*<div class="gl-grid[^>]*>(?:\s*<figure class="gl-pic">.*?</figure>)+\s*</div>\s*'
                     r'(?:<p class="gl-small">.*?</p>\s*)?', re.S)
PICTURE = re.compile(r'<img\b[^>]*\bsrc="data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)"[^>]*>')


def is_ink(r, g, b):
    return b > 165 and r < 95 and g < 125 and b - r > 105


LIMIT = 0.002


def ink_share(kind, data, folder, src=None):
    """The share of a picture's pixels that are the blue ink, read from a small BMP copy made by sips."""
    bmp = os.path.join(folder, 'p.bmp')
    if src is None:
        src = os.path.join(folder, 'p.' + ('jpg' if kind == 'jpeg' else kind))
        with open(src, 'wb') as f:
            f.write(data)
    subprocess.run(['sips', '-s', 'format', 'bmp', '-Z', '240', src, '--out', bmp], check=True, capture_output=True)
    with open(bmp, 'rb') as f:
        raw = f.read()
    start, = struct.unpack_from('<I', raw, 10)
    width, height = struct.unpack_from('<ii', raw, 18)
    bits, = struct.unpack_from('<H', raw, 28)
    step = bits // 8
    if step not in (3, 4):
        raise ValueError('a BMP with %d bits per pixel' % bits)
    row = (width * step + 3) // 4 * 4
    blue = 0
    for y in range(abs(height)):
        at = start + y * row
        for x in range(width):
            b, g, r = raw[at + x * step], raw[at + x * step + 1], raw[at + x * step + 2]
            if is_ink(r, g, b):
                blue += 1
    return blue / float(width * abs(height))


failed = False
for path in sys.argv[1:]:
    if path.lower().endswith(('.jpg', '.jpeg', '.png')):
        with tempfile.TemporaryDirectory() as folder:
            share = ink_share(None, None, folder, src=path)
        if share > LIMIT:
            print('  STILL BLUE: %s is %.1f%% blue ink' % (path, share * 100), file=sys.stderr)
            failed = True
        continue
    with open(path, encoding='utf-8') as f:
        page = f.read()
    cut = []

    def drop_frame(m):
        if not INK_INLINE.search(m.group(0)):
            return m.group(0)
        name = re.search(r'data-name="([^"]*)"', m.group(0))
        cut.append('the frame "%s"' % (name.group(1) if name else 'with no name'))
        return ''

    def drop_comparison(m):
        if '<figcaption>Version 1' not in m.group(0):
            return m.group(0)
        cut.append('the block "%s"' % re.sub(r'<[^>]+>', '', m.group(0).split('</h3>')[0]).strip())
        return ''

    out = COMPARE.sub(drop_comparison, FRAME.sub(drop_frame, page))
    if cut:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(out)
    print('  %s: %s' % (path, 'left out ' + ', '.join(cut) if cut else 'nothing to leave out'))

    with tempfile.TemporaryDirectory() as folder:
        for n, m in enumerate(PICTURE.finditer(out), 1):
            share = ink_share(m.group(1), base64.b64decode(m.group(2)), folder)
            if share > LIMIT:
                alt = re.search(r'\balt="([^"]*)"', m.group(0))
                print('  STILL BLUE in %s: picture %d is %.1f%% blue ink (%s)' % (path, n, share * 100, alt.group(1)[:70] if alt else 'no description'),
                      file=sys.stderr)
                failed = True

sys.exit(2 if failed else 0)
