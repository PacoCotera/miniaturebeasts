"""The edge peek of each arrow, reference | rewrite, each 450 x 600 (parity/play-arrows.mjs --stills), the pixel diff of the world view beside them, and a line of counts.
usage: python3 parity/beside-arrows.py <folder>     reads reference-peek-<dir>.png and rewrite-peek-<dir>.png; writes beside-peek-<dir>.png (reference | rewrite | the differing pixels in magenta) and prints the counts
"""
import sys
from PIL import Image


def cut565(c):
    r5, g6, b5 = c[0] >> 3, c[1] >> 2, c[2] >> 3
    return ((r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2))


folder = sys.argv[1]
for name in ('up', 'down', 'left', 'right'):
    ref = Image.open('%s/reference-peek-%s.png' % (folder, name)).convert('RGB')
    new = Image.open('%s/rewrite-peek-%s.png' % (folder, name)).convert('RGB')
    mask = Image.new('RGB', ref.size, (0, 0, 0))
    count = 0
    for y in range(32, 564):   # the world view: the screen's rows between the top bar and the bottom line
        for x in range(ref.width):
            if cut565(ref.getpixel((x, y))) != new.getpixel((x, y)):
                mask.putpixel((x, y), (255, 0, 255))
                count += 1
    out = Image.new('RGB', (ref.width * 3 + 20, ref.height), (255, 0, 255))
    out.paste(ref, (0, 0))
    out.paste(new, (ref.width + 10, 0))
    out.paste(mask, (2 * ref.width + 20, 0))
    out.save('%s/beside-peek-%s.png' % (folder, name))
    print('%s: %d of %d pixels of the view differ -> beside-peek-%s.png' % (name, count, ref.width * 532, name))
