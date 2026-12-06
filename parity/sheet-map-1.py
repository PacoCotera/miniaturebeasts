"""A sheet of the three levels of some places (from parity/dump-map-places.mjs) at 2x, one place a row on the pixel desk's own sheet's rows (the same columns), with the desk's sheet beside it.
usage: python3 parity/sheet-map-1.py <dump.json> <desk sheet png> <out png>"""
import json
import sys
from PIL import Image

dump = json.load(open(sys.argv[1]))
desk = Image.open(sys.argv[2]).convert('RGB')
pal = dump['palette']
ROW = 240          # the desk's row pitch at 2x
COLS = [5, 204, 354]
sheet = Image.new('RGB', (desk.width * 2 + 10, desk.height), (26, 26, 36))
for n, place in enumerate(dump['places']):
    for level, pic in enumerate(place['levels']):
        im = Image.new('RGB', (pic['w'], pic['h']))
        im.putdata([((pal[c] >> 16) & 255, (pal[c] >> 8) & 255, pal[c] & 255) for c in pic['pixels']])
        im = im.resize((pic['w'] * 2, pic['h'] * 2), Image.NEAREST)
        sheet.paste(im, (COLS[level], n * ROW + 16))
sheet.paste(desk, (desk.width + 10, 0))
sheet.save(sys.argv[3])
