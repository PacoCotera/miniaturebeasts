"""Prints the colours and size of a few pieces of baked/hud-art.json, and whether each colour is on baked/walk-art.json's palette.
usage: python3 parity/look-hud-piece.py <baked dir> <piece> ..."""
import json
import sys

d = sys.argv[1]
hud = json.load(open(d + '/hud-art.json'))['pieces']
pal = set(json.load(open(d + '/walk-art.json'))['palette'])
for name in sys.argv[2:]:
    p = hud[name]
    print(name, p['w'], p['h'], [('%06x' % c, c in pal) for c in p['colours']])
