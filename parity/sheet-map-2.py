# A sheet of stills side by side for the map step 2's pairs, each at its own size (the page's 450 x 600 one pixel to a pixel), a 6 px grey gap between.
# usage: python3 -I parity/sheet-map-2.py <out.png> <in1.png> [<in2.png> ...]
#        python3 -I parity/sheet-map-2.py --corner <out.png> <in.png> <scale>     the top bar's corner (4, 2, 24 x 28) alone, enlarged by whole numbers
import sys
from PIL import Image

GAP = 6


def sheet(out, paths):
    ims = [Image.open(p).convert('RGB') for p in paths]
    w = sum(i.width for i in ims) + GAP * (len(ims) - 1)
    h = max(i.height for i in ims)
    page = Image.new('RGB', (w, h), (60, 60, 60))
    x = 0
    for i in ims:
        page.paste(i, (x, 0))
        x += i.width + GAP
    page.save(out)


def corner(out, path, scale):
    im = Image.open(path).convert('RGB').crop((4, 2, 28, 30))
    im.resize((24 * scale, 28 * scale), Image.NEAREST).save(out)


if sys.argv[1] == '--corner':
    corner(sys.argv[2], sys.argv[3], int(sys.argv[4]))
else:
    sheet(sys.argv[1], sys.argv[2:])
