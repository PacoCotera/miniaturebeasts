"""Puts the reference's still (left) and the rewrite's (right) of one effect side by side, cropped to a box and made bigger, for the look beside it.
usage: python3 parity/beside-10.py <ref.png> <rw.png> <out.png> <x> <y> <w> <h> [scale]
"""
import sys
from PIL import Image

ref, rw, out, x, y, w, h = sys.argv[1], sys.argv[2], sys.argv[3], *map(int, sys.argv[4:8])
scale = int(sys.argv[8]) if len(sys.argv) > 8 else 2
a = Image.open(ref).convert('RGB').crop((x, y, x + w, y + h)).resize((w * scale, h * scale), Image.NEAREST)
b = Image.open(rw).convert('RGB').crop((x, y, x + w, y + h)).resize((w * scale, h * scale), Image.NEAREST)
sheet = Image.new('RGB', (w * scale * 2 + 8, h * scale), (40, 40, 40))
sheet.paste(a, (0, 0))
sheet.paste(b, (w * scale + 8, 0))
sheet.save(out)
