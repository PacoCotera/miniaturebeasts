"""Bakes the look view's pieces from the reference's own art files (art/look and art/ui in the pinned tree, ref-unpack.sh), 1:1, nothing redrawn:
  marks: you-here-still (24 x 30), look-take-pod, -fruit, -charge, -warm, -dew and -tuft -still (26 x 26), each as numbers of baked/walk-art.json's palette (256 is nothing), the way the page's walkReader reads them;
  wind: wind-N, wind-E, wind-S, wind-W (16 x 16), each laid on the bar's ink as the page's drawImage lays it on the bottom line, as a colour list and a colour number a pixel (the form of baked/hud-art.json).
usage: python3 parity/bake-look-art.py <reference tree> <baked/walk-art.json> <baked/hud-art.json> <out.json>
"""
import json
import sys
from PIL import Image

tree, walk_path, hud_path, out_path = sys.argv[1:5]
palette = json.load(open(walk_path))['palette']
hud = json.load(open(hud_path))['pieces']['check']
ink = hud['colours'][hud['px'][0]]   # the bottom line's ink: the top-left pixel of its first piece
NOTHING = 256   # a clear pixel; the palette's number 0 is the void colour (0c0a12, the outline of the marks) and is a pixel like any other
exact = {}
for i, c in enumerate(palette):
    if c not in exact:
        exact[c] = i


def rgba(path):
    im = Image.open(path).convert('RGBA')
    return im.size, list(im.getdata())


def nearest(k):
    """The palette number nearest a colour (never the void colour, number 0), as parity/bake-pieces-art.mjs lays the stone family on the palette."""
    r, g, b = (k >> 16) & 255, (k >> 8) & 255, k & 255
    best, best_d = 1, None
    for i in range(1, len(palette)):
        c = palette[i]
        d = (((c >> 16) & 255) - r) ** 2 + (((c >> 8) & 255) - g) ** 2 + ((c & 255) - b) ** 2
        if best_d is None or d < best_d:
            best, best_d = i, d
    return best


def mark(name, want_w, want_h, off_palette=False):
    """One mark; off_palette: the painted stone marks (look-take-charge, look-take-warm) hold colours the walk palette has not, each taken at its nearest."""
    (w, h), data = rgba('%s/prototypes/exploration/art/look/%s.png' % (tree, name))
    assert (w, h) == (want_w, want_h), (name, w, h)
    px = []
    for r, g, b, a in data:
        if a < 128:
            px.append(NOTHING)
            continue
        k = (r << 16) | (g << 8) | b
        if k not in exact:
            if not off_palette:
                raise SystemExit('%s: colour %06x is not on the walk palette' % (name, k))
            px.append(nearest(k))
            continue
        px.append(exact[k])
    return {'w': w, 'h': h, 'pixels': px}


def wind(letter):
    (w, h), data = rgba('%s/prototypes/exploration/art/ui/wind-%s.png' % (tree, letter))
    colours, index, px = [], {}, []
    for r, g, b, a in data:
        if a == 0:
            k = ink
        elif a == 255:
            k = (r << 16) | (g << 8) | b
        else:
            raise SystemExit('wind-%s has a half-clear pixel' % letter)
        if k not in index:
            index[k] = len(colours)
            colours.append(k)
        px.append(index[k])
    return {'w': w, 'h': h, 'colours': colours, 'px': px}


def fog(name):
    """One piece of the dark's soft edge (art/props/fog-edge-*): 1 where the piece paints the dark (its own pixel is the ink or the night dots, which the view's dither replaces), 0 where it is clear."""
    (w, h), data = rgba('%s/prototypes/exploration/art/props/fog-edge-%s.png' % (tree, name))
    return {'w': w, 'h': h, 'bits': [1 if a >= 128 else 0 for r, g, b, a in data]}


out = {
    'format': 1,
    'reference': 'f901589',
    'about': 'the look view: marks (you-here-still 24 x 30, then look-take-pod-still and look-take-fruit-still 26 x 26; palette numbers of walk-art.json, 256 nothing), the wind marks N, E, S, W (16 x 16, on the bar ink, colours and a number a pixel) and the pieces of the dark\'s soft edge the peek lays (run a, b, c of the look-around, 24 x 72, and the map\'s outer and inner corners, 26 x 26: a bit a pixel, 1 where the piece paints the dark); the reference\'s own files, 1:1',
    'marks': {'you': mark('you-here-still', 24, 30), 'pod': mark('look-take-pod-still', 26, 26), 'fruit': mark('look-take-fruit-still', 26, 26),
              'charge': mark('look-take-charge-still', 26, 26, True), 'warm': mark('look-take-warm-still', 26, 26, True), 'dew': mark('look-take-dew-still', 26, 26, True), 'tuft': mark('look-take-tuft-still', 26, 26, True)},
    'wind': [wind(c) for c in 'NESW'],
    'fog': {'runs': [fog('run-%s-peek' % k) for k in 'abc'], 'outer': fog('outer-map'), 'inner': fog('inner-map')},
}
open(out_path, 'w').write(json.dumps(out, separators=(',', ':')) + '\n')
print(out_path)
