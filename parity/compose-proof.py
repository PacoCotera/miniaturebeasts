"""Lays out polish 1's proof pictures: reference | before | after.
  full-NNN.png      the three whole stills at 450 x 600, side by side (presses 7, 16 and 18 of the scripted replay)
  bars-NNN.png      the top bar and the bottom line at 3x, one under the other for the three
  pawn-faces.png    the pawn at 3x in each of its four facings, one row a facing: reference | before | after
usage: python3 parity/compose-proof.py <out dir> <ref c29> <before c29> <after c29> <ref faces> <before faces> <after faces>
"""
import os
import sys
from PIL import Image, ImageDraw

out_dir, ref_a, old_a, new_a, ref_f, old_f, new_f = sys.argv[1:8]
os.makedirs(out_dir, exist_ok=True)
GAP = 10
MAGENTA = (255, 0, 255)


def load(folder, kind, press):
    return Image.open('%s/%s-%03d.png' % (folder, kind, press)).convert('RGB')


def caption(img, text):
    out = Image.new('RGB', (img.width, img.height + 14), (0, 0, 0))
    out.paste(img, (0, 14))
    ImageDraw.Draw(out).text((3, 1), text, fill=(255, 255, 255))
    return out


def across(images):
    w = sum(i.width for i in images) + GAP * (len(images) - 1)
    out = Image.new('RGB', (w, max(i.height for i in images)), MAGENTA)
    x = 0
    for i in images:
        out.paste(i, (x, 0))
        x += i.width + GAP
    return out


def down(images):
    h = sum(i.height for i in images) + GAP * (len(images) - 1)
    out = Image.new('RGB', (max(i.width for i in images), h), MAGENTA)
    y = 0
    for i in images:
        out.paste(i, (0, y))
        y += i.height + GAP
    return out


def zoom(img, box, s=3):
    return img.crop(box).resize(((box[2] - box[0]) * s, (box[3] - box[1]) * s), Image.NEAREST)


def cut565(c):
    r5, g6, b5 = c[0] >> 3, c[1] >> 2, c[2] >> 3
    return ((r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2))


PAWN_ORANGE = cut565((0xf2, 0x67, 0x1b))   # as the rewrite's 16-bit screen shows it


def pawn_centre(im):
    xs, ys = [], []
    for y in range(58, 500):
        for x in range(450):
            if im.getpixel((x, y)) == PAWN_ORANGE:
                xs.append(x)
                ys.append(y)
    return (min(xs) + max(xs)) // 2, (min(ys) + max(ys)) // 2


for press in (7, 16, 18):
    trio = [caption(load(ref_a, 'reference', press), 'reference'), caption(load(old_a, 'rewrite', press), 'before'), caption(load(new_a, 'rewrite', press), 'after')]
    across(trio).save('%s/full-%03d.png' % (out_dir, press))
    rows = []
    for name, folder, kind in (('reference', ref_a, 'reference'), ('before', old_a, 'rewrite'), ('after', new_a, 'rewrite')):
        im = load(folder, kind, press)
        rows.append(caption(zoom(im, (0, 0, 225, 32)), name + ': top bar, left half'))
        rows.append(caption(zoom(im, (225, 0, 450, 32)), name + ': top bar, right half'))
        rows.append(caption(zoom(im, (0, 564, 225, 600)), name + ': bottom line, left half'))
        rows.append(caption(zoom(im, (225, 564, 450, 600)), name + ': bottom line, right half'))
    down(rows).save('%s/bars-%03d.png' % (out_dir, press))

faces = []
for label, press in (('up', 4), ('right', 5), ('down', 25), ('left', 47)):
    r = load(ref_f, 'reference', press)
    cx, cy = pawn_centre(load(new_f, 'rewrite', press))
    box = (cx - 24, cy - 28, cx + 24, cy + 28)
    faces.append(across([caption(zoom(r, box), 'reference, facing ' + label), caption(zoom(load(old_f, 'rewrite', press), box), 'before'), caption(zoom(load(new_f, 'rewrite', press), box), 'after')]))
down(faces).save('%s/pawn-faces.png' % out_dir)
print('written to ' + out_dir)
