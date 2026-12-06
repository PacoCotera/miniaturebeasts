#!/usr/bin/env python3
"""Measures the paper box's left and right edges in each half of a pair picture (parity/pair.mjs), in the picture's own pixels, and
counts the pixels that differ between the halves, whole and inside the box's rows.
usage: python3 parity/box-edges.py <pair.png>"""
import sys
from PIL import Image

PAPER = (247, 232, 200)   # near the box's paper; matched within a tolerance
im = Image.open(sys.argv[1]).convert("RGB")
W, H = im.size
# the gutter is the run of magenta columns on the middle row
mid = H // 2
mag = [x for x in range(W) if im.getpixel((x, mid))[0] > 200 and im.getpixel((x, mid))[1] < 60 and im.getpixel((x, mid))[2] > 200]
g0, g1 = min(mag), max(mag) + 1
print("size", W, H, "gutter", g0, g1)
halves = {"reference": (0, g0), "rewrite": (g1, W)}
s = g0 // 450   # 2 for the 2x pictures, 1 for the older 1x ones
row = 350 * s
edges = {}
for name, (a, b) in halves.items():
    xs = [x for x in range(a, b) if sum(abs(p - q) for p, q in zip(im.getpixel((x, row)), PAPER)) < 40]
    edges[name] = (min(xs) - a, max(xs) - a + 1, b - a)
    print(name, "paper left", edges[name][0], "right", edges[name][1], "of", edges[name][2], "(2x picture pixels; page px = half)")
ref = im.crop((0, 0, g0, H))
rw = im.crop((g1, 0, W, H))
w = min(ref.size[0], rw.size[0])
d_all = d_box = 0
bx0, bx1 = edges["reference"][0], edges["reference"][1]
for y in range(H):
    for x in range(w):
        p, q = ref.getpixel((x, y)), rw.getpixel((x, y))
        if max(abs(p[i] - q[i]) for i in range(3)) > 8:
            d_all += 1
            if bx0 <= x < bx1 and 250 * s <= y <= 550 * s:
                d_box += 1
print("differing pixels (2x picture, over 8 in a channel): all", d_all, "inside the box's region", d_box)
