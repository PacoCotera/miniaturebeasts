"""Step 11c: each screen's reference still (left) and the rewrite's (right) at 2x, and the pixels that differ.
usage: python3 parity/beside-11c.py <reference folder> <rewrite folder> <name> [<name> ...]      writes <rewrite folder>/beside-<name>.png (2x) and prints the count and the box of the differing pixels
"""
import sys
from PIL import Image, ImageChops

ref_dir, new_dir = sys.argv[1], sys.argv[2]
for name in sys.argv[3:]:
    ref = Image.open('%s/%s.png' % (ref_dir, name)).convert('RGB')
    new = Image.open('%s/%s.png' % (new_dir, name)).convert('RGB')
    # the module draws in 16-bit colour (5-6-5): a channel is off by up to 7 from the reference's 8-bit colour, so only a larger difference counts
    rgb = ImageChops.difference(ref, new)
    diff = Image.merge('L', [c.point(lambda v: 255 if v > 8 else 0) for c in rgb.split()[:1]])
    for c in rgb.split()[1:]:
        diff = ImageChops.lighter(diff, c.point(lambda v: 255 if v > 8 else 0))
    box = diff.getbbox()
    count = sum(1 for v in diff.tobytes() if v)
    out = Image.new('RGB', (ref.width * 2 * 2 + 10, ref.height * 2), (255, 0, 255))
    out.paste(ref.resize((ref.width * 2, ref.height * 2), Image.NEAREST), (0, 0))
    out.paste(new.resize((new.width * 2, new.height * 2), Image.NEAREST), (ref.width * 2 + 10, 0))
    out.save('%s/beside-%s.png' % (new_dir, name))
    print('%s: %d pixels differ, box %s' % (name, count, box))
