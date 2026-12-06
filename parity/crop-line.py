"""Crops the bottom line of a reference still and the rewrite's of the same case, stacked and scaled 3x, to read the conditions section at the largest size.
usage: python3 parity/crop-line.py <folder> <name> <out.png>      reads reference-<name>.png and rewrite-<name>.png"""
import sys
import os
from PIL import Image

folder, name, out = sys.argv[1:4]
box = (0, 564, 450, 600)
a = Image.open(os.path.join(folder, 'reference-' + name + '.png')).convert('RGB').crop(box)
b = Image.open(os.path.join(folder, 'rewrite-' + name + '.png')).convert('RGB').crop(box)
sheet = Image.new('RGB', (450, 76), (255, 0, 255))
sheet.paste(a, (0, 0))
sheet.paste(b, (0, 40))
sheet.resize((450 * 3, 76 * 3), Image.NEAREST).save(out)
