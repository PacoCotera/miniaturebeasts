"""Bakes the effects' pictures from the reference's own art, 1:1, nothing redrawn: the find glint (art/props/find-glint-1.png) and the three supplies' icons (the top bar's pieces of baked/hud-art.json, which sit on
the bar's ink) as numbers of baked/walk-art.json's palette (256 is nothing).
usage: python3 parity/bake-fx-art.py <reference tree> <baked/walk-art.json> <baked/hud-art.json> <out.json>
"""
import json
import sys
from PIL import Image

tree, walk_path, hud_path, out_path = sys.argv[1:5]
palette = json.load(open(walk_path))['palette']
hud = json.load(open(hud_path))['pieces']
NOTHING = 256
exact = {}
for i, c in enumerate(palette):
    if c not in exact:
        exact[c] = i


def number(name, k):
    if k not in exact:
        raise SystemExit('%s: colour %06x is not on the walk palette' % (name, k))
    return exact[k]


def piece(name):
    im = Image.open('%s/prototypes/exploration/art/props/%s.png' % (tree, name)).convert('RGBA')
    w, h = im.size
    px = []
    raw = im.tobytes()
    for i in range(0, w * h * 4, 4):
        r, g, b, a = raw[i], raw[i + 1], raw[i + 2], raw[i + 3]
        px.append(NOTHING if a < 128 else number(name, (r << 16) | (g << 8) | b))
    return {'w': w, 'h': h, 'pixels': px}


def icon(name):
    p = hud[name]
    return {'w': p['w'], 'h': p['h'], 'pixels': [number(name, p['colours'][k]) for k in p['px']]}


out = {'format': 1, 'glint': piece('find-glint-1'), 'icons': [icon('energy'), icon('data'), icon('essence')]}
json.dump(out, open(out_path, 'w'), separators=(',', ':'))
print('glint', out['glint']['w'], out['glint']['h'], 'icons', [(i['w'], i['h']) for i in out['icons']])
