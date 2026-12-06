"""Compares the pawn, pixel by pixel, on the reference's still and the rewrite's of the same presses (the 5-6-5 cut of diff-still.py applied to the reference). The pawn is found as the box round the
pawn's own colours (its orange, rust and boots) in the world view, away from the bars and the message box; both stills must put it at the same place, and the box is compared whole.
usage: python3 parity/diff-pawn.py <reference folder> <rewrite folder> <press> [<press> ...]      reads reference-NNN.png and rewrite-NNN.png
"""
import sys
from PIL import Image

ORANGE = {(0xf2, 0x67, 0x1b), (0xa6, 0x42, 0x0c)}   # the pawn's body and its shade; the fruit and the bush use others


def cut565(c):
    r5, g6, b5 = c[0] >> 3, c[1] >> 2, c[2] >> 3
    return ((r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2))


def pawn_box(im, ref):
    xs, ys = [], []
    for y in range(58, 500):
        for x in range(0, 450):
            c = im.getpixel((x, y))
            if (cut565(c) if ref else c) in {cut565(o) for o in ORANGE}:
                xs.append(x)
                ys.append(y)
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


folder_a, folder_b = sys.argv[1], sys.argv[2]
bad = 0
for press in sys.argv[3:]:
    n = '%03d' % int(press)
    ref = Image.open('%s/reference-%s.png' % (folder_a, n)).convert('RGB')
    new = Image.open('%s/rewrite-%s.png' % (folder_b, n)).convert('RGB')
    ba, bb = pawn_box(ref, True), pawn_box(new, False)
    if ba is None or bb is None:
        print('press %s: the pawn was not found (reference %s, rewrite %s)' % (press, ba, bb))
        bad += 1
        continue
    x0, y0, x1, y1 = min(ba[0], bb[0]) - 4, min(ba[1], bb[1]) - 4, max(ba[2], bb[2]) + 5, max(ba[3], bb[3]) + 5
    diff = sum(1 for y in range(y0, y1) for x in range(x0, x1) if cut565(ref.getpixel((x, y))) != new.getpixel((x, y)))
    print('press %s: pawn at %s (reference) and %s (rewrite); box %dx%d: %d pixels differ' % (press, ba, bb, x1 - x0, y1 - y0, diff))
    bad += diff > 0 or ba != bb
print('presses not identical: %d' % bad)
