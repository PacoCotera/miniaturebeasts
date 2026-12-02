"""A box of the peek, reference | rewrite | difference, zoomed (nearest), to look at pixels.
usage: python3 parity/crop-peek.py <folder> <out.png> <x0> <y0> <x1> <y1> [zoom]      reads reference-held.png and rewrite-held.png; the third picture marks each pixel that differs (red) on the reference's, and prints how many
"""
import sys
from PIL import Image

folder, out_path = sys.argv[1], sys.argv[2]
box = tuple(int(v) for v in sys.argv[3:7])
zoom = int(sys.argv[7]) if len(sys.argv) > 7 else 4
ref = Image.open('%s/reference-held.png' % folder).convert('RGB').crop(box)
mine = Image.open('%s/rewrite-held.png' % folder).convert('RGB').crop(box)
diff = ref.copy()
n = 0
for y in range(ref.height):
    for x in range(ref.width):
        if max(abs(a - b) for a, b in zip(ref.getpixel((x, y)), mine.getpixel((x, y)))) > 12:   # the rewrite's screen is 16-bit colour: a pixel within 12 a channel is the same
            diff.putpixel((x, y), (255, 0, 0))
            n += 1
pics = [p.resize((p.width * zoom, p.height * zoom), Image.NEAREST) for p in (ref, mine, diff)]
out = Image.new('RGB', (sum(p.width for p in pics) + 20, pics[0].height), (255, 0, 255))
x = 0
for p in pics:
    out.paste(p, (x, 0))
    x += p.width + 10
out.save(out_path)
print(out_path, 'pixels that differ:', n, 'of', ref.width * ref.height)
