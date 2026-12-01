#!/usr/bin/env python3
"""Compares the world view of a reference still and the rewrite's still, pixel for pixel: the share of equal pixels in a region that holds no text (below the reference's teaching strip, above the message box),
and the colour pairs that differ most. usage: diff-day.py <reference.png> <rewrite.png> [y0 y1]"""
import sys
from collections import Counter
from PIL import Image

TOLERANCE = 8
ref = Image.open(sys.argv[1]).convert('RGB')
new = Image.open(sys.argv[2]).convert('RGB')
y0 = int(sys.argv[3]) if len(sys.argv) > 3 else 62
y1 = int(sys.argv[4]) if len(sys.argv) > 4 else 515
same = 0
total = 0
pairs = Counter()
for y in range(y0, y1):
    for x in range(0, 450):
        a = ref.getpixel((x, y))
        b = new.getpixel((x, y))
        total += 1
        if max(abs(a[0] - b[0]), abs(a[1] - b[1]), abs(a[2] - b[2])) <= TOLERANCE:   # the screen is 16-bit colour (5-6-5), so a colour is off by up to 8
            same += 1
        else:
            pairs[(a, b)] += 1
print(f'{sys.argv[2]}: {same} of {total} pixels equal ({100.0 * same / total:.1f}%) in rows {y0} to {y1}')
for (a, b), n in pairs.most_common(6):
    print(f'  {n:6d}  reference #{a[0]:02x}{a[1]:02x}{a[2]:02x}  rewrite #{b[0]:02x}{b[1]:02x}{b[2]:02x}')
