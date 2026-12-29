#!/usr/bin/env python3
"""Makes the web page set for the site's book reader from the current proof.
usage: book-web-build.py <proof folder> <out folder> [last page]
RERUN THIS after each proof publish (editorial book/scribus/v256/proof/), so the site shows only the published proof.
Alt text: reads book/copy/site/book-pages-alt.json from the editorial desk (set BOOK_ALT_JSON to its path) into pages.json.
Reads v256-pNN.png (one page) and v256-pNN-MM.png (a spread: left half = page NN, right half = page MM), skips the 300 dpi and
diff files, writes one webp per page (pNNN.webp, 900 px wide) and pages.json, the one list the reader reads."""
import json
import os
import re
import sys
from pathlib import Path
from PIL import Image

WIDTH = 900
QUALITY = 78
SPREAD = re.compile(r'v256-p(\d+)(?:-(\d+))?\.png')


def page_images(proof):
    """Yields (page number, PIL image) for every page of the proof."""
    for path in sorted(proof.iterdir()):
        found = SPREAD.fullmatch(path.name)
        if not found:
            continue
        first = int(found[1])
        second = int(found[2]) if found[2] else None
        if second is not None and second != first + 1:
            continue
        image = Image.open(path).convert('RGB')
        if second is None and image.width < image.height * 1.2:
            yield first, image
            continue
        half = image.width // 2
        yield first, image.crop((0, 0, half, image.height))
        if second is not None:
            yield second, image.crop((half, 0, image.width, image.height))


def main():
    proof, out = Path(sys.argv[1]), Path(sys.argv[2])
    last = int(sys.argv[3]) if len(sys.argv) > 3 else 256
    out.mkdir(parents=True, exist_ok=True)
    kept = []
    height = 0
    for number, image in page_images(proof):
        if number > last:
            continue
        height = round(WIDTH * image.height / image.width)
        image.resize((WIDTH, height), Image.LANCZOS).save(out / ('p%03d.webp' % number), 'WEBP', quality=QUALITY, method=6)
        kept.append(number)
    kept.sort()
    alt = json.loads(Path(os.environ.get('BOOK_ALT_JSON', '/home/mb/mb/editorial/book/copy/site/book-pages-alt.json')).read_text())
    manifest = {'pages': 256, 'width': WIDTH, 'height': height, 'folder': 'pages/', 'have': kept, 'alt': {n: alt[str(n)] for n in kept}}
    (out.parent / 'pages.json').write_text(json.dumps(manifest, separators=(',', ':')) + '\n')
    print(len(kept), 'pages')


main()
