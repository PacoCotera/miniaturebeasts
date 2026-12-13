"""python3 patch.py <dir> <out> <seed:cell>...      (build time; after render.mjs made <dir>/r-<seed>-<cell>.rgb/.json)
Cuts each patch into the picture the Station shows and its data file, with compose.py's steps (land-pictures-3): the 48 px drawing is
resampled once to 18.2857 px a tile (28 tiles fill the 512 px between the Station's bars), set on mist, and the mist fades in over the
patch's edge. Writes <out>/land-<seed>-<cell>.png (1024 x 512) and <out>/land-<seed>-<cell>.json (the size in tiles, where the patch
stands in the picture, and the ground class of each tile). With --sheet <file> also a contact sheet of all of them."""
import json
import sys
import numpy as np
from PIL import Image, ImageDraw

MIST = (214, 222, 216)
VIEW_W, VIEW_H, TILES_W, TILES_H = 1024, 512, 48, 28
TILE = VIEW_H / TILES_H
PW = round(TILES_W * TILE)


def misted(g, keep, feather=26):
    """Mist round the land: outside `keep` the mist's colour, fading in over `feather` px at its edge."""
    a = np.asarray(g).astype(float)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(float)
    x0, y0, x1, y1 = keep
    dist = np.minimum.reduce([xx - x0, x1 - xx, yy - y0, y1 - yy])
    rng = np.random.default_rng(7)
    noise = np.asarray(Image.fromarray((rng.random((a.shape[0] // 8 + 1, a.shape[1] // 8 + 1)) * 255).astype('uint8'))
                       .resize((a.shape[1], a.shape[0]), Image.BICUBIC)).astype(float) / 255
    t = np.clip((dist + noise * 14 - 4) / feather, 0, 1)[..., None]
    mist = np.array(MIST) - (yy[..., None] / a.shape[0]) * np.array([18, 14, 10]) - noise[..., None] * 8
    return Image.fromarray((a * t + mist * (1 - t)).clip(0, 255).astype('uint8'))


def make(src, name, out):
    meta = json.load(open(f'{src}/r-{name}.json'))
    land = Image.frombytes('RGB', (meta['width'], meta['height']), open(f'{src}/r-{name}.rgb', 'rb').read())
    ox = (VIEW_W - PW) // 2
    g = Image.new('RGB', (VIEW_W, VIEW_H), MIST)
    g.paste(land.resize((PW, VIEW_H), Image.LANCZOS), (ox, 0))
    g = misted(g, (ox, 0, ox + PW, VIEW_H))
    g.save(f'{out}/land-{name}.png', optimize=True)
    json.dump({'tiles': [TILES_W, TILES_H], 'at': [ox, 0], 'tile': round(TILE, 4), 'classes': meta['classes'], **({'landmark': meta['landmark']} if 'landmark' in meta else {})},
              open(f'{out}/land-{name}.json', 'w'), separators=(',', ':'))
    return g, meta


def main():
    src, out, *rest = sys.argv[1:]
    sheet = None
    if '--sheet' in rest:
        at = rest.index('--sheet')
        sheet = rest[at + 1]
        del rest[at:at + 2]
    names = [p.replace(':', '-') for p in rest]
    made = [(n, make(src, n, out)[0]) for n in names]
    if sheet:
        cols, tw, th = 4, 480, 240
        rows = (len(made) + cols - 1) // cols
        im = Image.new('RGB', (cols * tw, rows * (th + 18)), (30, 34, 40))
        d = ImageDraw.Draw(im)
        for i, (n, g) in enumerate(made):
            x, y = (i % cols) * tw, (i // cols) * (th + 18)
            im.paste(g.resize((tw, th), Image.LANCZOS), (x, y + 18))
            d.text((x + 6, y + 3), f'{i + 1}  seed-cell {n}', fill=(236, 236, 240))
        im.save(sheet)


main()
