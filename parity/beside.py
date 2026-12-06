"""Puts the reference's still and the rewrite's still of the same press side by side: reference on the left, rewrite on the right, 450 x 600 each.
usage: python3 parity/beside.py <folder> <press> [<press> ...]     reads reference-NNN.png and rewrite-NNN.png, writes beside-NNN.png
"""
import sys
from PIL import Image

folder = sys.argv[1]
for press in sys.argv[2:]:
    n = '%03d' % int(press) if press.isdigit() else press   # a name like 032c (step 4's Case stills) is used as it is
    ref = Image.open('%s/reference-%s.png' % (folder, n)).convert('RGB')
    new = Image.open('%s/rewrite-%s.png' % (folder, n)).convert('RGB')
    out = Image.new('RGB', (ref.width + 10 + new.width, max(ref.height, new.height)), (255, 0, 255))
    out.paste(ref, (0, 0))
    out.paste(new, (ref.width + 10, 0))
    out.save('%s/beside-%s.png' % (folder, n))
    print('beside-%s.png' % n)
