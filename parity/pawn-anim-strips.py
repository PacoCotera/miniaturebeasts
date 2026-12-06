# Frame strips of the pawn's step: the reference's frames above the rewrite's, x4, every drawn frame labelled with its time.
# Reads the pictures parity/pawn-anim-frames.mjs wrote (<raw>/<ref|new>-<Arrow>-<ms>.png), crops a window round the pawn
# (the bounding box of what changed in the view over the step) and writes <out>/step-<dir>.png and <out>/measure.json.
# usage: python3 parity/pawn-anim-strips.py <raw folder> <out folder>
import glob, json, os, re, sys
from PIL import Image, ImageChops, ImageDraw, ImageFont

raw, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
WIN = 96          # the window, in screen pixels, round the pawn
SCALE = 4
STEP_END = {"ref": 130, "new": 170}   # frames after this are the message line, not the step
VIEW = (0, 56, 450, 560)   # the world view on the 450 x 600 screen (the bars are left out of the diff)
font = ImageFont.load_default(size=22)
small = ImageFont.load_default(size=18)


def frames_of(page, arrow):
    got = []
    for f in glob.glob(f'{raw}/{page}-{arrow}-*.png'):
        t = int(re.search(r'-(\d+)\.png$', f).group(1))
        if t <= STEP_END[page]:
            got.append((t, f))
    return sorted(got)


def hair_box(f):
    """The bounding box of the pawn's hair (165, 65, 8, a few steps either way) in one picture's view."""
    im = Image.open(f).convert('RGB')
    xs, ys = [], []
    for y in range(VIEW[1], VIEW[3]):
        for x in range(VIEW[0], VIEW[2]):
            r, g, b = im.getpixel((x, y))
            if 140 <= r <= 190 and 45 <= g <= 85 and b <= 35:
                xs.append(x); ys.append(y)
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def window(frames):
    """The window round the pawn over the step: the union of where his hair is, in the frames of the step."""
    box = None
    for t, f in frames:
        d = hair_box(f)
        if d:
            box = d if box is None else (min(box[0], d[0]), min(box[1], d[1]), max(box[2], d[2]), max(box[3], d[3]))
    if box is None:
        return (0, 0, WIN, WIN), 0
    cx, cy = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2 + 8
    x0 = max(0, min(450 - WIN, cx - WIN // 2))
    y0 = max(0, min(600 - WIN, cy - WIN // 2))
    return (x0, y0, x0 + WIN, y0 + WIN), 1


def row(frames, label):
    box, _ = window(frames)
    cell = WIN * SCALE
    img = Image.new('RGB', (cell * len(frames) + 6 * (len(frames) - 1), cell + 34), (20, 20, 28))
    d = ImageDraw.Draw(img)
    for i, (t, f) in enumerate(frames):
        pic = Image.open(f).convert('RGB').crop(box).resize((cell, cell), Image.NEAREST)
        x = i * (cell + 6)
        img.paste(pic, (x, 34))
        d.text((x + 6, 4), 'before' if t == 0 else f'{t} ms', fill=(255, 255, 255), font=font)
    d.text((150, 8), label, fill=(240, 200, 90), font=small)
    return img


info = {}
for arrow in ('ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'):
    ref, new = frames_of('ref', arrow), frames_of('new', arrow)
    rr = row(ref, f'reference: {len(ref) - 1} drawn positions')
    rn = row(new, f'rewrite: {len(new) - 1} drawn positions')
    w = max(rr.width, rn.width)
    sheet = Image.new('RGB', (w, rr.height + rn.height + 10), (20, 20, 28))
    sheet.paste(rr, (0, 0))
    sheet.paste(rn, (0, rr.height + 10))
    name = arrow[5:].lower()
    sheet.save(f'{out}/step-{name}.png')
    info[name] = {'reference_ms': [t for t, _ in ref], 'rewrite_ms': [t for t, _ in new]}
json.dump(info, open(f'{out}/measure.json', 'w'), indent=1)
print(json.dumps(info))
