"""The walk before the hold, reference | rewrite, each 450 x 600 (parity/shoot-hold.mjs writes <name>-walk.png).
usage: python3 parity/beside-walk.py <folder> <out.png>
"""
import sys
from PIL import Image

folder, out_path = sys.argv[1], sys.argv[2]
pics = [Image.open('%s/%s-walk.png' % (folder, n)).convert('RGB') for n in ('reference', 'rewrite')]
out = Image.new('RGB', (pics[0].width + pics[1].width + 10, max(p.height for p in pics)), (255, 0, 255))
out.paste(pics[0], (0, 0))
out.paste(pics[1], (pics[0].width + 10, 0))
out.save(out_path)
print(out_path)
