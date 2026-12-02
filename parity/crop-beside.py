"""Writes the reference's and the rewrite's pictures of one box side by side (the reference left), scaled up, for the eye: usage: python3 parity/crop-beside.py <ref.png> <rewrite.png> <x0> <y0> <x1> <y1> <out.png> [scale]"""
import sys
from PIL import Image

ref, new = Image.open(sys.argv[1]).convert('RGB'), Image.open(sys.argv[2]).convert('RGB')
x0, y0, x1, y1 = [int(v) for v in sys.argv[3:7]]
scale = int(sys.argv[8]) if len(sys.argv) > 8 else 6
a, b = ref.crop((x0, y0, x1, y1)), new.crop((x0, y0, x1, y1))
w, h = (x1 - x0) * scale, (y1 - y0) * scale
out = Image.new('RGB', (w * 2 + 8, h), (255, 0, 255))
out.paste(a.resize((w, h), Image.NEAREST), (0, 0))
out.paste(b.resize((w, h), Image.NEAREST), (w + 8, 0))
out.save(sys.argv[7])
