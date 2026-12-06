"""Compares the baked HUD pieces' places on the reference's still and on the rewrite's, through the 5-6-5 cut (see diff-still.py).
The top bar's pieces stand at the same place on both. The bottom line's check mark stands at the same place when both have words for the check button (press 16 of the replay); the arrow with "Leave" stands
after those words, whose font differs, so it is compared where the rewrite has none (it stands first, at x 8; the reference's stood at x 118 behind "Keep still", press 7).
usage: python3 parity/diff-pieces.py <reference-007.png> <rewrite-007.png> <reference-016.png> <rewrite-016.png>
"""
import sys
from PIL import Image


def cut565(c):
    r5, g6, b5 = c[0] >> 3, c[1] >> 2, c[2] >> 3
    return ((r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2))


def differ(ref, new, rx, ry, nx, ny, w, h):
    n = 0
    for j in range(h):
        for i in range(w):
            if cut565(ref.getpixel((rx + i, ry + j))) != new.getpixel((nx + i, ny + j)):
                n += 1
    return n


ref7, new7, ref16, new16 = [Image.open(p).convert('RGB') for p in sys.argv[1:5]]
# name, reference still, rewrite still, reference x, y, rewrite x, y, w, h
CHECKS = [
    ('reach grid', ref7, new7, 5, 4, 5, 4, 23, 23), ('shield bars', ref7, new7, 31, 9, 31, 9, 26, 14), ('pod slots', ref7, new7, 62, 6, 62, 6, 34, 20),
    ('energy icon and 0', ref7, new7, 222, 9, 222, 9, 25, 14), ('data icon and 0', ref7, new7, 252, 9, 252, 9, 26, 14), ('essence icon and 0', ref7, new7, 283, 9, 283, 9, 26, 14),
    ('battery', ref7, new7, 417, 11, 417, 11, 15, 9), ('radio', ref7, new7, 435, 11, 435, 11, 9, 9),
    ('top bar edge line', ref7, new7, 0, 31, 0, 31, 450, 1), ('bottom line edge line', ref7, new7, 0, 564, 0, 564, 450, 1),
    ('check mark', ref16, new16, 8, 576, 8, 576, 14, 12), ('arrow and Leave', ref7, new7, 118, 576, 8, 576, 60, 14),
]
bad = 0
for name, a, b, rx, ry, nx, ny, w, h in CHECKS:
    n = differ(a, b, rx, ry, nx, ny, w, h)
    print('%-24s %d of %d pixels differ' % (name, n, w * h))
    bad += n > 0
print('pieces not identical: %d' % bad)
