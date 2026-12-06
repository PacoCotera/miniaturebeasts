"""The long Call, three stills side by side: before (the build live before the change) | after (the rewrite) | the reference, each 450 x 600, Call held.
usage: python3 parity/beside-hold.py <folder>     reads before-held.png, rewrite-held.png and reference-held.png (parity/shoot-hold.mjs), writes beside-hold.png
"""
import sys
from PIL import Image

folder = sys.argv[1]
names = ['before', 'rewrite', 'reference']
pics = [Image.open('%s/%s-held.png' % (folder, n)).convert('RGB') for n in names]
out = Image.new('RGB', (sum(p.width for p in pics) + 10 * (len(pics) - 1), max(p.height for p in pics)), (255, 0, 255))
x = 0
for p in pics:
    out.paste(p, (x, 0))
    x += p.width + 10
out.save('%s/beside-hold.png' % folder)
print('beside-hold.png')
