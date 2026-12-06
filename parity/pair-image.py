"""Puts one pair on one picture: the reference left, the rewrite right, a thin label on each, 2x.
usage: python3 pair-image.py <ref.png> <rw.png> <out.png> <title> <verdict>
verdict is 'pair ok' or 'pair DIFFERENT: ...'; a different pair is marked red on both labels and is not comparable."""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFont

ref_file, rw_file, out_file, title, verdict = sys.argv[1:6]
SCALE = 2
BAR = 14
GAP = 6
ref = Image.open(ref_file).convert('RGB')
rw = Image.open(rw_file).convert('RGB')
ok = verdict == 'pair ok'
colour = (40, 40, 40) if ok else (160, 20, 20)
width = ref.width + GAP + rw.width
height = max(ref.height, rw.height) + BAR
img = Image.new('RGB', (width, height), (255, 0, 255))
draw = ImageDraw.Draw(img)
draw.rectangle([0, 0, ref.width - 1, BAR - 1], fill=colour)
draw.rectangle([ref.width + GAP, 0, width - 1, BAR - 1], fill=colour)
font = ImageFont.load_default()
draw.text((3, 1), 'REFERENCE f901589 | ' + title, fill=(255, 255, 255), font=font)
draw.text((ref.width + GAP + 3, 1), 'REWRITE | ' + verdict, fill=(255, 255, 255), font=font)
img.paste(ref, (0, BAR))
img.paste(rw, (ref.width + GAP, BAR))
img.resize((width * SCALE, height * SCALE), Image.NEAREST).save(out_file)
# How much the two pictures differ, in pixels of the 450 x 600 canvas (the label bar is not counted). The reference's colours sit 1 to 4 units off the rewrite's on most pixels
# (docs/stills.md), so only a difference of more than VISIBLE in a channel counts.
VISIBLE = 8
if ref.size != rw.size:
    print('sizes differ')
else:
    print(sum(1 for p in ImageChops.difference(ref, rw).getdata() if max(p) > VISIBLE))
