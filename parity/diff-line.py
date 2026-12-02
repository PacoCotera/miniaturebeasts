"""Counts, for each weather case in a folder of stills, the pixels of the bottom line (rows 564 to 600) where the reference's and the rewrite's differ by more than 30 in all three channels, and the box of them.
usage: python3 parity/diff-line.py <folder>"""
import sys
import glob
import os
import numpy as np
from PIL import Image

folder = sys.argv[1]
for ref_path in sorted(glob.glob(os.path.join(folder, 'reference-*.png'))):
    name = os.path.basename(ref_path)[len('reference-'):-4]
    a = np.asarray(Image.open(ref_path).convert('RGB').crop((0, 564, 450, 600))).astype(int)
    b = np.asarray(Image.open(os.path.join(folder, 'rewrite-' + name + '.png')).convert('RGB').crop((0, 564, 450, 600))).astype(int)
    d = np.abs(a - b).min(axis=2) > 30
    ys, xs = np.nonzero(d)
    box = (int(xs.min()), int(ys.min()) + 564, int(xs.max()), int(ys.max()) + 564) if len(xs) else None
    print(f'{name}: {int(d.sum())} differ in the line; box {box}')
