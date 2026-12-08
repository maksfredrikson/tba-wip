#!/usr/bin/env python3
"""Name the frames and headings a copied page has lost since the last commit.

    git show HEAD:guide/index.html | python3 -I tools/lost.py guide/index.html

The earlier page comes in on standard input, the new one is the file. It prints one line for each named frame
and each heading the earlier page had and the new one has not, and nothing when none is missing. It changes no
file and always ends without an error: a frame can be taken out on purpose, so this is a thing to look at
before pushing, not a stop.

Why it exists: on 8 Dec 2026 an edit in the guide's source lost 120 lines by accident (the Halftone rules and the
start of "The gradient", with four frames). The guide's own self-check did not see it, because it only looks at
the frames that are there.
"""
import re
import sys


def parts(page):
    body = page[page.find('<body'):] if '<body' in page else page
    frames = re.findall(r'<(?:section|div) class="slide[^"]*"[^>]*data-name="([^"]*)"', body)
    heads = [re.sub(r'<[^>]+>', '', m.group(2)).strip()
             for m in re.finditer(r'<(h[23])(?![^>]*class="title)[^>]*>(.*?)</\1>', body, flags=re.S)]
    return frames, heads


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    before = sys.stdin.read()
    if not before.strip():
        return                                  # no earlier copy to compare with
    with open(sys.argv[1], encoding='utf-8') as f:
        after = f.read()
    (f0, h0), (f1, h1) = parts(before), parts(after)
    gone_frames = [x for x in f0 if x not in f1]
    gone_heads = [x for x in h0 if x not in h1]
    if gone_frames or gone_heads:
        print('  LOOK: %s has lost, since the last commit:' % sys.argv[1])
        for x in gone_frames:
            print('    the frame "%s"' % x)
        for x in gone_heads:
            print('    the heading "%s"' % x)
        print('  If that was not meant, the source lost it: do not push, and tell whoever keeps the source.')


if __name__ == '__main__':
    main()
