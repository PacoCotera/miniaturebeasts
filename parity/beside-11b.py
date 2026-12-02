"""Puts the reference's still and the rewrite's still of each step 11b screen side by side (reference left, rewrite right, 450 x 600 each), a third panel marking the pixels that differ, and prints how many do.
usage: python3 parity/beside-11b.py <rewrite stills folder> <out folder> [<name> ...]     names: case-1 case-2 log-1 log-2 card-1 card-2 card-3 (default: all)
The reference's stills are /home/mb/mb/scratch/rewrite-ref-stills/<name>.png; the rewrite's are <rewrite folder>/rewrite-<name>.png (parity/shoot-11b.mjs).
"""
import os
import sys
from PIL import Image, ImageChops

REF = '/home/mb/mb/scratch/rewrite-ref-stills'
folder, out = sys.argv[1:3]
names = sys.argv[3:] or ['case-1', 'case-2', 'log-1', 'log-2', 'card-1', 'card-2', 'card-3']
os.makedirs(out, exist_ok=True)
for name in names:
    ref = Image.open('%s/%s.png' % (REF, name)).convert('RGB')
    new = Image.open('%s/rewrite-%s.png' % (folder, name)).convert('RGB')
    cut = ref.point(lambda v: v)   # the rewrite's screen is a 16-bit frame buffer: the reference goes through the same cut (5-6-5 bits, widened again) before the two are compared
    px = cut.load()
    for y in range(cut.height):
        for x in range(cut.width):
            r, g, b = px[x, y]
            r5, g6, b5 = r >> 3, g >> 2, b >> 3
            px[x, y] = ((r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2))
    diff = ImageChops.difference(cut, new).convert('L').point(lambda v: 255 if v else 0)
    n = sum(1 for v in diff.tobytes() if v)
    sheet = Image.new('RGB', (ref.width * 3 + 20, ref.height), (255, 0, 255))
    sheet.paste(ref, (0, 0))
    sheet.paste(new, (ref.width + 10, 0))
    sheet.paste(diff.convert('RGB'), (ref.width * 2 + 20, 0))
    sheet.save('%s/beside-%s.png' % (out, name))
    print('%s: %d of %d pixels differ (%.2f%%)' % (name, n, ref.width * ref.height, 100.0 * n / (ref.width * ref.height)))
