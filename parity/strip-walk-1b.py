# The strip of the walk's stills (parity/walk-places-1b.mjs): the map at the reach size after 1, 2, 3 and 4 places walked, each at 450 x 600, the places walked named under each.
# The page's canvas is 303 x 404 in the stills; each is enlarged to 450 x 600. Under each map a caption: the places walked so far, each with its name from the field's bottom line the first time he was in it.
# usage: python3 parity/strip-walk-1b.py <stills folder> <expedition n> <out png> <cell,cell,...: the places walked in order> [<names folder>]
import sys
from PIL import Image, ImageDraw, ImageFont
folder, n, out, cells = sys.argv[1], int(sys.argv[2]), sys.argv[3], [int(c) for c in sys.argv[4].split(',')]
names = sys.argv[5] if len(sys.argv) > 5 else folder
W, H, CAP = 450, 600, 200
font = ImageFont.load_default(size=15)
sheet = Image.new('RGB', (len(cells) * (W + 10) + 10, H + CAP + 40), (50, 50, 50))
d = ImageDraw.Draw(sheet)
d.text((10, 8), f'expedition {n}: the map at the reach size after 1, 2, 3 and 4 places walked (450 x 600 each)', fill=(240, 240, 240), font=font)
for k in range(len(cells)):
    x0 = 10 + k * (W + 10)
    sheet.paste(Image.open(f'{folder}/e{n}-walked-{k + 1}.png').convert('RGB'), (x0, 32))   # the page's own 450 x 600 canvas
    d.text((x0, 32 + H + 4), f'{k + 1} walked', fill=(255, 255, 255), font=font)
    for j in range(k + 1):
        line = Image.open(f'{names}/name-{cells[j]}.png').convert('RGB')
        w, h = line.size
        crop = line.crop((w * 70 // 303, h - h * 58 // 404, w * 233 // 303, h - h * 32 // 404))   # the name's box above the bottom line, as the field shows it on entering
        sheet.paste(crop, (x0, 32 + H + 24 + j * 40))
        d.text((x0 + 260, 32 + H + 32 + j * 40), f'place {cells[j]}', fill=(200, 200, 200), font=font)
sheet.save(out)
