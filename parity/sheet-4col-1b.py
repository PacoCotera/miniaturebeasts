# The six sheets of the map's first step as four columns (rewrite-map-1b): the proposal mock | the LIVE JS game's same screen | the built rewrite | today's (the old rewrite map), each 450 x 600, with under each sheet what the rewrite
# DROPS until step 3 against the JS column and what it gains (the owner sees the trade, plainly).
# The JS and built columns are the page's own canvases from one pair of runs (parity/pair-rw-1b.mjs and parity/shoot-js-1b.mjs, same seed, same start place, same presses). The mock and today's columns are map-1's own pictures,
# cut from its sheets in runs/rewrite-map-1/ (the proposal mock; the old rewrite build 96bd8ce on seed 61, start place 295): they are not shot again.
# usage: python3 parity/sheet-4col-1b.py <runs/rewrite-map-1b folder> <runs/rewrite-map-1 folder>
import json
import textwrap
import sys
from PIL import Image, ImageDraw, ImageFont

here, before = sys.argv[1], sys.argv[2]
W, H = 450, 600
GAP = 10
TOP = 44
OLD_TOP = 30
WRAP = 200
font = ImageFont.load_default(size=15)
small = ImageFont.load_default(size=14)
SHEETS = [
    ('a', 'sheet-a-start-map', 'a-start-map', 'a: the start map'),
    ('b', 'sheet-b-reach-set-out', 'b-reach-set-out', 'b: the reach view at the set-out'),
    ('c', 'sheet-c-menu-map-row', 'c-menu', 'c: the menu in a place (the rewrite has the Map row and its icon)'),
    ('d', 'sheet-d-map-at-reach-after-walk', 'd-map-after-walk', 'd: the map after a walk of places'),
    ('e', 'sheet-e-whole-land', 'e-whole-land', 'e: the whole land after Call (the JS: the menu\'s Full map)'),
    ('f', 'sheet-f-second-start-map', 'f-second-start-map', 'f: the start map of the second expedition'),
]
words = json.load(open(f'{here}/sheet-words.json'))


def old_cut(name, col):
    sheet = Image.open(f'{before}/{name}.png').convert('RGB')
    x = {'mock': 10, 'today': 930}[col]
    return sheet.crop((x, OLD_TOP, x + W, OLD_TOP + H))   # map-1's sheets had their pictures 30 px down


for key, old_name, shot, title in SHEETS:
    lines = words[key]
    wrapped = {k: [textwrap.wrap(row, WRAP) for row in lines[k]] for k in ('drops', 'gains', 'notes')}
    rows_n = sum(len(w) for k in wrapped for w in wrapped[k])
    cap_h = 30 + 22 * (rows_n + 3)
    sheet = Image.new('RGB', (4 * W + 5 * GAP, TOP + H + cap_h), (50, 50, 50))
    d = ImageDraw.Draw(sheet)
    d.text((GAP, 4), title, fill=(255, 255, 255), font=font)
    heads = ['proposal mock', 'the live JS game (f901589)', 'the built rewrite (this build, as deployed to /rewrite/)', 'today\'s (the old rewrite map)']
    imgs = [old_cut(old_name, 'mock'), Image.open(f'{here}/pair/js1/{shot}.png').convert('RGB'), Image.open(f'{here}/pair/rw/{shot}.png').convert('RGB'), old_cut(old_name, 'today')]
    for i, im in enumerate(imgs):
        x0 = GAP + i * (W + GAP)
        d.text((x0, TOP - 17), heads[i], fill=(230, 230, 230), font=small)
        sheet.paste(im, (x0, TOP))
    y = TOP + H + 10
    for head, group in (('Dropped until step 3, against the JS column:', 'drops'), ('Gained:', 'gains'), ('Notes:', 'notes')):
        d.text((GAP, y), head, fill=(255, 210, 120), font=small)
        y += 22
        for row in wrapped[group]:
            for n, text in enumerate(row):
                d.text((GAP + 12, y), ('- ' if n == 0 else '  ') + text, fill=(235, 235, 235), font=small)
                y += 22
    sheet.save(f'{here}/{old_name}-1b.png')
    print(key, sheet.size)
