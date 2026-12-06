# One walk of both pages as a gif: the reference on the left, the rewrite on the right, a 192 px window round the pawn at x2, a picture every 16 ms
# (kept every second one, shown 32 ms each: real time). Reads <raw>/route-<ref|new>-NNNN.png from parity/pawn-anim-frames.mjs --route.
# usage: python3 parity/pawn-anim-gif.py <raw folder> <out gif>
import glob, sys
from PIL import Image, ImageDraw, ImageFont

raw, out = sys.argv[1], sys.argv[2]
WIN, SCALE, VIEW = 192, 2, (0, 56, 450, 560)
font = ImageFont.load_default(size=20)
last = {}


def pawn_at(im, key):
    xs, ys = [], []
    for y in range(VIEW[1], VIEW[3], 1):
        for x in range(VIEW[0], VIEW[2], 1):
            r, g, b = im.getpixel((x, y))
            if 140 <= r <= 190 and 45 <= g <= 85 and b <= 35:
                xs.append(x); ys.append(y)
    if xs:
        last[key] = ((min(xs) + max(xs)) // 2, (min(ys) + max(ys)) // 2)
    return last.get(key, (225, 300))


def crop(f, key):
    im = Image.open(f).convert('RGB')
    cx, cy = pawn_at(im, key)
    x0 = max(0, min(450 - WIN, cx - WIN // 2))
    y0 = max(0, min(600 - WIN, cy - WIN // 2))
    return im.crop((x0, y0, x0 + WIN, y0 + WIN)).resize((WIN * SCALE, WIN * SCALE), Image.NEAREST)


refs = sorted(glob.glob(f'{raw}/route-ref-*.png'))
news = sorted(glob.glob(f'{raw}/route-new-*.png'))
frames = []
for i in range(0, min(len(refs), len(news)), 2):
    a, b = crop(refs[i], 'ref'), crop(news[i], 'new')
    sheet = Image.new('RGB', (a.width * 2 + 8, a.height + 30), (20, 20, 28))
    sheet.paste(a, (0, 30))
    sheet.paste(b, (a.width + 8, 30))
    d = ImageDraw.Draw(sheet)
    d.text((6, 4), 'reference', fill=(240, 200, 90), font=font)
    d.text((a.width + 14, 4), 'rewrite', fill=(240, 200, 90), font=font)
    d.text((sheet.width - 90, 4), f'{i * 16} ms', fill=(255, 255, 255), font=font)
    frames.append(sheet.convert('P', palette=Image.ADAPTIVE))
frames[0].save(out, save_all=True, append_images=frames[1:], duration=40, loop=0)
print(len(frames), 'frames', out)
