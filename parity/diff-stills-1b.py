# Prints the count of differing pixels between each png of folder A and the png of the same name in folder B (the map's stills before and after a change that must not move a pixel).
# usage: python3 parity/diff-stills-1b.py <folder A> <folder B>      exit 1 if any pixel differs or a file is missing
import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]
bad = 0
for name in sorted(f for f in os.listdir(a) if f.endswith('.png')):
    if not os.path.exists(os.path.join(b, name)):
        print(name, 'MISSING in B'); bad += 1; continue
    ia, ib = Image.open(os.path.join(a, name)).convert('RGB'), Image.open(os.path.join(b, name)).convert('RGB')
    if ia.size != ib.size:
        print(name, 'SIZE', ia.size, ib.size); bad += 1; continue
    n = sum(1 for p in ImageChops.difference(ia, ib).getdata() if p != (0, 0, 0))
    print(f'{name}: {n} differing pixels of {ia.size[0] * ia.size[1]}')
    bad += 1 if n else 0
print('identical' if bad == 0 else f'{bad} differ')
sys.exit(1 if bad else 0)
