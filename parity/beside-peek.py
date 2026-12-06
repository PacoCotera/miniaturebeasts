"""The peek, reference | rewrite, each 450 x 600 (parity/shoot-hold.mjs), and the same two cut to a box at 2x.
usage: python3 parity/beside-peek.py <folder> <out prefix> [x0 y0 x1 y1]      reads reference-held.png and rewrite-held.png; writes <prefix>.png (whole) and <prefix>-2x.png (the box, default the view's middle)
"""
import sys
from PIL import Image

folder, prefix = sys.argv[1], sys.argv[2]
box = tuple(int(v) for v in sys.argv[3:7]) if len(sys.argv) >= 7 else (60, 220, 390, 450)
pics = [Image.open('%s/%s-held.png' % (folder, n)).convert('RGB') for n in ('reference', 'rewrite')]


def beside(images, gap=10):
    out = Image.new('RGB', (sum(p.width for p in images) + gap * (len(images) - 1), max(p.height for p in images)), (255, 0, 255))
    x = 0
    for p in images:
        out.paste(p, (x, 0))
        x += p.width + gap
    return out


beside(pics).save(prefix + '.png')
zoom = [p.crop(box).resize(((box[2] - box[0]) * 2, (box[3] - box[1]) * 2), Image.NEAREST) for p in pics]
beside(zoom).save(prefix + '-2x.png')
print(prefix + '.png', prefix + '-2x.png')
