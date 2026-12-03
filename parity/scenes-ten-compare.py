import sys
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]
for n in "walk press map cargo case probe menu night fog boot storm stormnight".split():
    x = Image.open(f"{a}/{n}.png").convert("RGBA")
    y = Image.open(f"{b}/{n}.png").convert("RGBA")
    if x.size != y.size:
        print(n, "SIZE", x.size, y.size)
        continue
    d = ImageChops.difference(x, y)
    px = sum(1 for p in d.getdata() if p != (0, 0, 0, 0))
    print(n, x.size, "differing pixels:", px)
