"""Compares the reference's still and the rewrite's still of the same place when the two pages stand at different scroll rests: finds the shift of the rewrite's picture against the reference's (the ground is
the same, so the correlation of the two world views peaks at it), lays them over each other, and lists the groups of differing pixels (through the 5-6-5 cut the rewrite's screen has) with their box and count.
usage: python3 parity/diff-pieces-boxes.py <reference.png> <rewrite.png> [--mask out.png] [--skip-pawn]
The world view is rows 32 to 563 of the 450 x 600 screen. A group is the differing pixels within 6 px of each other; a group of 40 or fewer pixels is listed as `dust`.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

args = sys.argv[1:]
mask_out = None
if '--mask' in args:
    i = args.index('--mask')
    mask_out = args[i + 1]
    del args[i:i + 2]


def cut565(a):
    r5, g6, b5 = a[..., 0] >> 3, a[..., 1] >> 2, a[..., 2] >> 3
    return np.stack([(r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2)], axis=-1)


ref = np.asarray(Image.open(args[0]).convert('RGB')).astype(np.int32)
new = np.asarray(Image.open(args[1]).convert('RGB')).astype(np.int32)
Y0, Y1 = 32, 564
a, b = ref[Y0:Y1], new[Y0:Y1]
ga, gb = a.sum(axis=-1).astype(float), b.sum(axis=-1).astype(float)
ga -= ga.mean()
gb -= gb.mean()
corr = np.fft.ifft2(np.fft.fft2(ga) * np.conj(np.fft.fft2(gb))).real
py, px = np.unravel_index(np.argmax(corr), corr.shape)
sy = py if py < ga.shape[0] // 2 else py - ga.shape[0]
sx = px if px < ga.shape[1] // 2 else px - ga.shape[1]   # ref(x + sx, y + sy) is rewrite(x, y)
print('shift of the rewrite against the reference: dx %d, dy %d' % (sx, sy))
h, w = a.shape[:2]
ys, xs = max(0, -sy), max(0, -sx)
ye, xe = min(h, h - sy), min(w, w - sx)
A = cut565(a[ys + sy:ye + sy, xs + sx:xe + sx])
B = b[ys:ye, xs:xe]
diff = np.any(A != B, axis=-1)
print('overlap %d x %d, %d pixels differ' % (xe - xs, ye - ys, int(diff.sum())))
grown = ndimage.binary_dilation(diff, iterations=6)
lab, n = ndimage.label(grown)
rows = []
for k in range(1, n + 1):
    m = (lab == k) & diff
    c = int(m.sum())
    if c == 0:
        continue
    yy, xx = np.where(m)
    rows.append((c, xx.min() + xs, yy.min() + ys + Y0, xx.max() + xs, yy.max() + ys + Y0))
rows.sort(reverse=True)
dust = sum(r[0] for r in rows if r[0] <= 40)
for c, x0, y0, x1, y1 in rows:
    if c > 40:
        print('group of %d pixels in the rewrite\'s box x %d..%d, y %d..%d' % (c, x0, x1, y0, y1))
print('dust (groups of 40 or fewer): %d pixels' % dust)
if mask_out:
    img = np.zeros((h, w, 3), dtype=np.uint8)
    img[ys:ye, xs:xe][diff] = (255, 0, 255)
    Image.fromarray(img).save(mask_out)
