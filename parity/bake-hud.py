"""Bakes the pieces of the reference's top bar and bottom line that the rewrite shows, from a still of the reference game's own page (pinned commit, parity/shoot-ref-1c.mjs), as they are drawn:
the reach grid, a shield bar, an empty pod slot, the three counter icons and a zero, the battery and the radio bars, the check mark and "<-Leave". Each piece is the still's own pixels at 1:1, in the
colours the reference drew, on the bar's ink: nothing is redrawn or recoloured. The rewrite's own layout (src/data/hud.mjs) says where each stands.
usage: python3 parity/bake-hud.py <reference still at the start of the walk, 450 x 600> <out.json>
"""
import json
import sys
from PIL import Image

# name, x, y, w, h in the reference's 450 x 600 screen: found by looking for what is not the bar's ink (the first of each piece, in the start state)
PIECES = [
    ('grid', 5, 4, 23, 23),
    ('shield', 31, 9, 8, 14),
    ('pod_empty', 62, 6, 16, 20),
    ('energy', 222, 10, 12, 12),
    ('zero', 239, 9, 8, 14),
    ('data', 252, 9, 14, 14),
    ('essence', 283, 9, 14, 14),
    ('battery', 417, 11, 15, 9),
    ('radio', 435, 11, 9, 9),
    ('check', 8, 576, 14, 12),
    ('leave', 118, 576, 60, 14),
]

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
if im.size != (450, 600):
    raise SystemExit('the still is %dx%d, not 450x600' % im.size)
pieces = {}
for name, x, y, w, h in PIECES:
    colours, index, px = [], {}, []
    for j in range(h):
        for i in range(w):
            c = im.getpixel((x + i, y + j))
            k = (c[0] << 16) | (c[1] << 8) | c[2]
            if k not in index:
                index[k] = len(colours)
                colours.append(k)
            px.append(index[k])
    pieces[name] = {'w': w, 'h': h, 'ref_x': x, 'ref_y': y, 'colours': colours, 'px': px}
doc = {
    'format': 1,
    'reference': 'f901589',
    'about': 'pieces of the reference game top bar and bottom line, cropped from its own still at 1:1: colours (0xRRGGBB) and px (one colour number a pixel, row by row); ref_x, ref_y is where the reference draws it',
    'pieces': pieces,
}
with open(out, 'w') as f:
    json.dump(doc, f, separators=(',', ':'))
    f.write('\n')
print('%d pieces, %d pixels, written to %s' % (len(pieces), sum(p['w'] * p['h'] for p in pieces.values()), out))
