"""The share of the world view's pixels that are equal in the reference's still and the rewrite's, for each press, and where the others are: the view between the teaching strip under the top bar and the message box
at the foot (rows 56 to 500 of the 450 x 600 still), which holds the ground, the props, the veil, the pawn and the wild Loikas. The lines of text over it (the strip, the message box) are other steps' words.
The rewrite's screen is a 16-bit (5-6-5) frame buffer, so the reference's colours are put through the same cut first (as diff-still.py --q565 does).
usage: python3 parity/diff-loikas.py <folder> <press> [<press> ...]     reads reference-NNN.png and rewrite-NNN.png
"""
import sys
from PIL import Image

BOX = (0, 56, 450, 500)


def cut565(c):
    r5, g6, b5 = c[0] >> 3, c[1] >> 2, c[2] >> 3
    return ((r5 << 3) | (r5 >> 2), (g6 << 2) | (g6 >> 4), (b5 << 3) | (b5 >> 2))


folder = sys.argv[1]
for press in sys.argv[2:]:
    n = '%03d' % int(press)
    ref = Image.open('%s/reference-%s.png' % (folder, n)).convert('RGB').crop(BOX)
    new = Image.open('%s/rewrite-%s.png' % (folder, n)).convert('RGB').crop(BOX)
    wrong = 0
    xs, ys = [], []
    for y in range(ref.height):
        for x in range(ref.width):
            if cut565(ref.getpixel((x, y))) != new.getpixel((x, y)):
                wrong += 1
                xs.append(x)
                ys.append(y + BOX[1])
    total = ref.width * ref.height
    box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1) if wrong else None
    print('press %s: %d of %d pixels differ (%.2f%%), within %s' % (press, wrong, total, 100.0 * wrong / total, box))
