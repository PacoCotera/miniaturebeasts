"""Bakes the pictures step 11b's screens show from the reference's own art files (the pinned tree, ref-unpack.sh), 1:1, nothing redrawn:
  baked/face-art.json: the six part-of-day pictures (art/day-dial/frames/day-<part>.png, 14 x 14) at 1x for the Companion's top bar and at 2x (nearest pixel, as the page draws them with smoothing off) for the Log's margin,
    and the Log's sketch of a met Loika (prototypes/exploration/art/ui/log-sketch-loika-48.png, 48 x 48); each as a colour list (0xAARRGGBB) and an index a pixel.
  baked/cards.json and baked/cards/<dusk|night|dawn>.bin: the dusk, night and dawn cards (prototypes/exploration/art/cards/<name>-card-450x600.png), each as its own colour list (at most 256) and one byte a pixel.
usage: python3 parity/bake-faces.py <reference tree> <baked folder>
"""
import json
import os
import sys
from PIL import Image

tree, out = sys.argv[1:3]
PARTS = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night']   # the order of data/day.mjs
CARDS = ['dusk', 'night', 'dawn']                                    # the order of data/cards.mjs


def pixels(path, want_w, want_h):
    im = Image.open(path).convert('RGBA')
    assert im.size == (want_w, want_h), (path, im.size)
    return list(im.get_flattened_data()) if hasattr(im, 'get_flattened_data') else list(im.getdata())


def piece(data, w, h):
    colours, index, px = [], {}, []
    for r, g, b, a in data:
        k = (a << 24) | (r << 16) | (g << 8) | b if a else 0   # a clear pixel is one colour, 0
        if k not in index:
            index[k] = len(colours)
            colours.append(k)
        px.append(index[k])
    return {'w': w, 'h': h, 'colours': colours, 'px': px}


def double(data, w, h):
    return [data[(y >> 1) * w + (x >> 1)] for y in range(h * 2) for x in range(w * 2)], w * 2, h * 2


day = []
for p in PARTS:
    data = pixels('%s/art/day-dial/frames/day-%s.png' % (tree, p), 14, 14)
    big, w2, h2 = double(data, 14, 14)
    day.append({'part': p, 'one': piece(data, 14, 14), 'two': piece(big, w2, h2)})
sketch = piece(pixels('%s/prototypes/exploration/art/ui/log-sketch-loika-48.png' % tree, 48, 48), 48, 48)
doc = {'format': 1, 'reference': 'f901589',
       'about': 'day: the six part-of-day pictures at 1x (14 x 14, the top bar of the Case and the Log) and 2x (the Log margin); sketch: the Log\'s 48 x 48 sketch of a met Loika; colours are 0xAARRGGBB, 0 is clear',
       'day': day, 'sketch': sketch}
with open(out + '/face-art.json', 'w') as f:
    f.write(json.dumps(doc, separators=(',', ':')) + '\n')

os.makedirs(out + '/cards', exist_ok=True)
cards = []
for name in CARDS:
    data = pixels('%s/prototypes/exploration/art/cards/%s-card-450x600.png' % (tree, name), 450, 600)
    colours, index, raw = [], {}, bytearray()
    for r, g, b, a in data:
        assert a == 255, name
        k = (r << 16) | (g << 8) | b
        if k not in index:
            index[k] = len(colours)
            colours.append(k)
        raw.append(index[k])
    assert len(colours) <= 256, name
    with open('%s/cards/%s.bin' % (out, name), 'wb') as f:
        f.write(bytes(raw))
    cards.append({'name': name, 'colours': colours})
with open(out + '/cards.json', 'w') as f:
    f.write(json.dumps({'format': 1, 'reference': 'f901589', 'w': 450, 'h': 600, 'about': 'the dusk, night and dawn cards, the art desk\'s signed paintings at 1:1: each a colour list (0xRRGGBB) and cards/<name>.bin one colour number a pixel', 'cards': cards}, separators=(',', ':')) + '\n')
print('baked', [(c['name'], len(c['colours'])) for c in cards], 'sketch colours', len(sketch['colours']))
