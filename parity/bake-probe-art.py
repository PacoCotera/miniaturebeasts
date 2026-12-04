"""Step 11a: the pictures of the Probe and her page, cut from the reference's own stills and signed files at 1:1, in the colours it drew them (nothing is redrawn or recoloured): the 36 sign tiles
(the Probe's grid of the reference with every sign met, parity/shoot-probe-tiles.mjs: 40 x 40 each, the slate panel with its picture), the cut of her on her page (96 x 88, the plain coat, from a
still of her page) and the six pictures of the part of day (the art desk's signed 14 x 14 files, on the top bar's ink). Each picture is a colour list and a colour number a pixel.
usage: python3 parity/bake-probe-art.py <tiles still> <tile-ids.json> <her page still> <probe still, the Probe on the map> <reference tree> <out.json>
"""
import json
import sys
from PIL import Image

INK = (0x1a, 0x17, 0x25)
PARTS = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night']
TILE_X, TILE_Y, TILE_STEP, TILE_COLS, TILE_SIZE = 21, 230, 46, 9, 40
HER = (22, 114, 96, 88)
ENERGY = (328, 77)


def piece(im):
    """One piece: the picture's pixels as a colour list and a colour number a pixel."""
    colours, index, px = [], {}, []
    for j in range(im.height):
        for i in range(im.width):
            c = im.getpixel((i, j))
            k = (c[0] << 16) | (c[1] << 8) | c[2]
            if k not in index:
                index[k] = len(colours)
                colours.append(k)
            px.append(index[k])
    return {'w': im.width, 'h': im.height, 'colours': colours, 'px': px}


tiles_path, ids_path, her_path, probe_path, ref, out = sys.argv[1:7]
tiles = Image.open(tiles_path).convert('RGB')
if tiles.size != (450, 600):
    raise SystemExit('the tiles still is %dx%d, not 450x600' % tiles.size)
ids = json.load(open(ids_path))
pieces = {}
for i, name in enumerate(ids):
    x = TILE_X + TILE_STEP * (i % TILE_COLS)
    y = TILE_Y + TILE_STEP * (i // TILE_COLS)
    pieces['tile_' + name] = piece(tiles.crop((x, y, x + TILE_SIZE, y + TILE_SIZE)))
her = Image.open(her_path).convert('RGB')
pieces['her'] = piece(her.crop((HER[0], HER[1], HER[0] + HER[2], HER[1] + HER[3])))
for part in PARTS:
    png = Image.open(ref + '/art/day-dial/frames/day-' + part + '.png').convert('RGBA')
    bar = Image.new('RGBA', png.size, INK + (255,))
    pieces['day_' + part] = piece(Image.alpha_composite(bar, png).convert('RGB'))

# the view's ground under the Probe (the reference's viewBg): the night colour with a slate dot at (i + 3, j + 3) for each multiple of 8 whose sum is an even number of eights, in a 64 x 64 tile
NIGHT = (0x29, 0x25, 0x3a)
SLATE = (0x3d, 0x39, 0x54)
STONE = (0x5d, 0x59, 0x74)
VIEW_Y = 32


def ground(x0, y0, w, h):
    """The ground's pixels in the box whose top left is (x0, y0) of the screen."""
    im = Image.new('RGB', (w, h), NIGHT)
    for j in range(h):
        for i in range(w):
            tx, ty = x0 + i, y0 + j - VIEW_Y
            if tx % 8 == 3 and ty % 8 == 3 and ((tx % 64 - 3) // 8 + (ty % 64 - 3) // 8) % 2 == 0:
                im.putpixel((i, j), SLATE)
    return im


pieces['bg'] = piece(ground(0, VIEW_Y, 64, 64))
# the Energy icon beside the hold, with the ground behind it, as the reference drew it (16 x 16 round its 12 x 12): the bar's piece assets/hud/energy.png has the top bar's ink behind it
probe = Image.open(probe_path).convert('RGB')
pieces['energy'] = piece(probe.crop((ENERGY[0], ENERGY[1], ENERGY[0] + 16, ENERGY[1] + 16)))
# a free place in the hold (the reference's dashedRect 16 x 20, dash 2 and 2) on that ground, for the three slots a tier holds
for k in range(3):
    x0, y0 = 250 + 22 * k, 76
    im = ground(x0, y0, 16, 20)
    for i in range(0, 16, 4):
        for d in range(min(2, 16 - i)):
            im.putpixel((i + d, 0), STONE)
            im.putpixel((i + d, 19), STONE)
    for j in range(0, 20, 4):
        for d in range(min(2, 20 - j)):
            im.putpixel((0, j + d), STONE)
            im.putpixel((15, j + d), STONE)
    pieces['slot_%d' % k] = piece(im)
doc = {'format': 1, 'reference': 'f901589', 'about': 'the Probe\'s sign tiles, her cut and the parts of the day, cut from the reference at 1:1 (parity/bake-probe-art.py)', 'pieces': pieces}
with open(out, 'w') as f:
    json.dump(doc, f, separators=(',', ':'))
    f.write('\n')
print('%d pieces to %s' % (len(pieces), out))
