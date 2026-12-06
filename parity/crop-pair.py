"""Crops the same box out of a reference still and the rewrite's, enlarged, side by side. usage: crop-pair.py <reference.png> <rewrite.png> <x0> <y0> <x1> <y1> <scale> <out.png>"""
import sys
from PIL import Image

ref = Image.open(sys.argv[1]).convert('RGB')
new = Image.open(sys.argv[2]).convert('RGB')
x0, y0, x1, y1, scale = [int(v) for v in sys.argv[3:8]]
box = (x0, y0, x1, y1)
a = ref.crop(box).resize(((x1 - x0) * scale, (y1 - y0) * scale), Image.NEAREST)
b = new.crop(box).resize(((x1 - x0) * scale, (y1 - y0) * scale), Image.NEAREST)
out = Image.new('RGB', (a.width + 8 + b.width, a.height), (255, 0, 255))
out.paste(a, (0, 0))
out.paste(b, (a.width + 8, 0))
out.save(sys.argv[8])
