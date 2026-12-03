"""Puts her chip's icon (the first row of the field menu) of the reference's still and of the rewrite's still beside each other at 12x: reference left, rewrite right, a label on each.
usage: python3 parity/beside-chip.py <reference.png> <rewrite.png> <out.png> [x0 y0 x1 y1]     the box is in the 450 x 600 screen's pixels (default: the first row's icon)
"""
import sys
from PIL import Image, ImageDraw

ref_path, new_path, out_path = sys.argv[1:4]
box = tuple(int(v) for v in sys.argv[4:8]) if len(sys.argv) >= 8 else (100, 34, 128, 58)
SCALE = 12
w, h = (box[2] - box[0]) * SCALE, (box[3] - box[1]) * SCALE
sheet = Image.new('RGB', (w * 2 + 10, h + 14), (255, 0, 255))
for i, (label, path) in enumerate((('reference', ref_path), ('rewrite', new_path))):
    crop = Image.open(path).convert('RGB').crop(box).resize((w, h), Image.NEAREST)
    ImageDraw.Draw(sheet).text((i * (w + 10) + 2, 0), label, fill=(255, 255, 255))
    sheet.paste(crop, (i * (w + 10), 14))
sheet.save(out_path)
print(out_path, sheet.size)
