"""Puts the top bar's day strip of the reference's still and of the rewrite's still beside each other at 8x: reference above, rewrite below, a label on each, for the given presses.
usage: python3 parity/beside-dial.py <folder> <out.png> <press> [<press> ...]     reads reference-NNN.png and rewrite-NNN.png (shoot-day-2.mjs)
"""
import sys
from PIL import Image, ImageDraw

BOX = (318, 4, 388, 30)   # the dial's frame with its notches, a little margin
SCALE = 8
folder, out_path, presses = sys.argv[1], sys.argv[2], sys.argv[3:]
cw, ch = (BOX[2] - BOX[0]) * SCALE, (BOX[3] - BOX[1]) * SCALE
sheet = Image.new('RGB', (cw, len(presses) * (2 * (ch + 14) + 10)), (255, 0, 255))
y = 0
for press in presses:
    n = '%03d' % int(press)
    for who in ('reference', 'rewrite'):
        im = Image.open('%s/%s-%s.png' % (folder, who, n)).convert('RGB').crop(BOX).resize((cw, ch), Image.NEAREST)
        ImageDraw.Draw(sheet).text((2, y), '%s, light %s' % (who, press), fill=(255, 255, 255))
        sheet.paste(im, (0, y + 14))
        y += ch + 14
    y += 10
sheet.save(out_path)
print(out_path, sheet.size)
