"""Puts the reference's still and the rewrite's still of the same state of step 7 side by side: reference on the left, rewrite on the right, 450 x 600 each.
usage: python3 parity/beside-7.py <reference folder (shoot-ref-7.mjs)> <rewrite folder (play-7.mjs)> <out folder>
"""
import sys
from PIL import Image

ref_dir, new_dir, out_dir = sys.argv[1:4]
PAIRS = [
    ('menu', 'end-journey-2-menu'),
    ('case-end', 'end-journey-5-tally-done'),
    ('sealed', 'end-journey-6-sealed'),
    ('case-crate', 'end-journey-8-case-with-crate'),
]
for name, new_name in PAIRS:
    ref = Image.open('%s/reference-%s.png' % (ref_dir, name)).convert('RGB')
    new = Image.open('%s/%s.png' % (new_dir, new_name)).convert('RGB')
    out = Image.new('RGB', (ref.width + 10 + new.width, max(ref.height, new.height)), (255, 0, 255))
    out.paste(ref, (0, 0))
    out.paste(new, (ref.width + 10, 0))
    out.save('%s/beside-%s.png' % (out_dir, name))
    print(name)
