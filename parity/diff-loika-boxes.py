"""Counts the pixels that differ (after the 5-6-5 cut) in the box round each wild Loika of a still pair, so the sprite's own pixels are told from the rest of the view.
usage: python3 parity/diff-loika-boxes.py <folder> <press>:<x0>,<y0>,<x1>,<y1> [...]      reads reference-NNN.png and rewrite-NNN.png
"""
import sys
from PIL import Image


def cut565(c):
    r5, g6, b5 = c[0] >> 3, c[1] >> 2, c[2] >> 3
    return ((r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2))


folder = sys.argv[1]
for spec in sys.argv[2:]:
    press, box = spec.split(':')
    x0, y0, x1, y1 = [int(v) for v in box.split(',')]
    n = '%03d' % int(press)
    ref = Image.open('%s/reference-%s.png' % (folder, n)).convert('RGB')
    new = Image.open('%s/rewrite-%s.png' % (folder, n)).convert('RGB')
    bad = sum(1 for y in range(y0, y1) for x in range(x0, x1) if cut565(ref.getpixel((x, y))) != new.getpixel((x, y)))
    print('press %s box %s: %d of %d pixels differ' % (press, box, bad, (x1 - x0) * (y1 - y0)))
