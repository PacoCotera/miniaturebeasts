#!/usr/bin/env python3
"""The tone of told land over seen land on a map still, before and after the tone change (rewrite-map-3, item 1).

usage: python3 parity/tone-ratio.py <before.png> <after.png> [top bottom]

The two stills are of the same state taken before and after the change. The pixels that differ between them are the told land (the only
thing the change moves); the seen land is the pixels the two share inside the land rows (top to bottom, default 20 to 380: below the top bar
and above the bottom line) that are not the map's dark (the two darkest colours, ink and night, are left out) and not the text. Prints the
mean brightness (Rec. 601 luma) of the told pixels before and after, of the seen pixels, and the ratio told over seen for both.
"""
import sys
import numpy as np
from PIL import Image


def load(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(float)


def luma(rgb):
    return 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]


def main():
    before, after = load(sys.argv[1]), load(sys.argv[2])
    top = int(sys.argv[3]) if len(sys.argv) > 3 else 20
    bottom = int(sys.argv[4]) if len(sys.argv) > 4 else 380
    rows = np.zeros(before.shape[:2], bool)
    rows[top:bottom] = True
    moved = (before != after).any(axis=2) & rows
    lb, la = luma(before), luma(after)
    same = ~moved & rows & (lb > 30)
    told_before, told_after, seen = lb[moved].mean(), la[moved].mean(), lb[same].mean()
    print('told pixels %d  seen pixels %d' % (moved.sum(), same.sum()))
    print('mean brightness: told before %.1f  told after %.1f  seen %.1f' % (told_before, told_after, seen))
    print('told over seen: before %.2f  after %.2f' % (told_before / seen, told_after / seen))


main()
