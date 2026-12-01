"""Compares the reference's still and the rewrite's still of the same press, pixel by pixel, in a box of the 450 x 600 screen (default: the world view, rows 32 to 563).
Prints how many pixels differ and where, then a list of the differing pixels' colours (up to 6), and optionally writes the difference as a magenta mask.
usage: python3 parity/diff-still.py <reference.png> <rewrite.png> [x0 y0 x1 y1] [--mask out.png]      (the box's far corner is excluded)
"""
import sys
from PIL import Image

args = [a for a in sys.argv[1:]]
mask_out = None
# The rewrite's screen is a 16-bit (5-6-5) frame buffer, so the reference's colours are put through the same cut (LVGL keeps the high 5, 6, 5 bits; the canvas widens them again) before they are compared.
q565 = '--q565' in args
if q565:
    args.remove('--q565')


def cut565(c):
    r5, g6, b5 = c[0] >> 3, c[1] >> 2, c[2] >> 3
    return ((r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2))


if '--mask' in args:
    i = args.index('--mask')
    mask_out = args[i + 1]
    del args[i:i + 2]
ref = Image.open(args[0]).convert('RGB')
new = Image.open(args[1]).convert('RGB')
x0, y0, x1, y1 = [int(v) for v in args[2:6]] if len(args) >= 6 else (0, 32, 450, 564)
diff = []
for y in range(y0, y1):
    for x in range(x0, x1):
        a, b = ref.getpixel((x, y)), new.getpixel((x, y))
        if q565:
            a = cut565(a)
        if a != b:
            diff.append((x, y, a, b))
print('box (%d,%d)-(%d,%d): %d of %d pixels differ' % (x0, y0, x1, y1, len(diff), (x1 - x0) * (y1 - y0)))
if diff:
    xs, ys = [d[0] for d in diff], [d[1] for d in diff]
    print('where: x %d..%d, y %d..%d' % (min(xs), max(xs), min(ys), max(ys)))
    for x, y, a, b in diff[:6]:
        print('  (%d,%d) reference %02x%02x%02x rewrite %02x%02x%02x' % ((x, y) + a + b))
if mask_out:
    out = Image.new('RGB', (450, 600), (0, 0, 0))
    for x, y, a, b in diff:
        out.putpixel((x, y), (255, 0, 255))
    out.save(mask_out)
