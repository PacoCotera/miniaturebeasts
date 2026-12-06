"""Puts the reference's still and the rewrite's still of each weather case side by side (reference left, rewrite right, 450 x 600 each) and counts, over the world view (rows 32 to 563):
 - the pixels that differ between the two pages in this case (they also differ with no weather: the rewrite's camera, the wild Loika and the place's name are not the reference's still's),
 - the pixels the weather changed in each page (the case against the same page's clear still of the same clock), and how many of those both pages changed.
usage: python3 parity/beside-weather.py <folder>      reads reference-<name>.png and rewrite-<name>.png (and clear-day, clear-night), writes beside-<name>.png, prints the counts
"""
import sys
import glob
import os
import numpy as np
from PIL import Image

THRESH = 30   # the two pages' colours differ a little everywhere (the page's canvas and LVGL's); a pixel counts as different when its three channels differ by more than 30 in all
BOX = (0, 32, 450, 564)
folder = sys.argv[1]


def load(kind, name):
    path = os.path.join(folder, kind + '-' + name + '.png')
    return np.asarray(Image.open(path).convert('RGB').crop(BOX)).astype(int) if os.path.exists(path) else None


for ref_path in sorted(glob.glob(os.path.join(folder, 'reference-*.png'))):
    name = os.path.basename(ref_path)[len('reference-'):-4]
    rw_path = os.path.join(folder, 'rewrite-' + name + '.png')
    if not os.path.exists(rw_path):
        continue
    a = Image.open(ref_path).convert('RGB')
    b = Image.open(rw_path).convert('RGB')
    out = Image.new('RGB', (a.width + b.width, max(a.height, b.height)))
    out.paste(a, (0, 0))
    out.paste(b, (a.width, 0))
    out.save(os.path.join(folder, 'beside-' + name + '.png'))
    ra, rb = load('reference', name), load('rewrite', name)
    total = ra.shape[0] * ra.shape[1]
    between = int((np.abs(ra - rb).sum(axis=2) > THRESH).sum())
    clock = name.split('-')[-1]
    ca, cb = load('reference', 'clear-' + clock), load('rewrite', 'clear-' + clock)
    line = f'{name}: between the pages {between} of {total} differ'
    if ca is not None and cb is not None and name != 'clear-' + clock:
        wa = np.abs(ra - ca).sum(axis=2) > THRESH
        wb = np.abs(rb - cb).sum(axis=2) > THRESH
        line += f'; weather changed {int(wa.sum())} in the reference, {int(wb.sum())} in the rewrite, {int((wa & wb).sum())} in both'
    print(line)
