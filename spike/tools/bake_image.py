"""Turns one PNG into an LVGL 9 indexed picture (I8: a 256-entry palette, then one byte a pixel) as a C file.
The pixels are not changed: each distinct colour of the PNG becomes one palette entry.
usage: python3 tools/bake_image.py <picture.png> <c name> <out.c>
"""
import sys
from PIL import Image


def bake(png_path, name, out_path):
    im = Image.open(png_path).convert("RGBA")
    w, h = im.size
    palette = []
    index_of = {}
    indexes = []
    for r, g, b, a in im.get_flattened_data():
        key = (0, 0, 0, 0) if a == 0 else (r, g, b, a)
        if key not in index_of:
            if len(palette) == 256:
                raise SystemExit(f"{png_path}: more than 256 colours")
            index_of[key] = len(palette)
            palette.append(key)
        indexes.append(index_of[key])
    data = []
    for i in range(256):
        r, g, b, a = palette[i] if i < len(palette) else (0, 0, 0, 0)
        data += [b, g, r, a]
    data += indexes
    rows = []
    for i in range(0, len(data), 24):
        rows.append("    " + ", ".join(f"0x{v:02x}" for v in data[i:i + 24]) + ",")
    text = [
        f"/* Made by tools/bake_image.py from {png_path.split('/')[-1]}: do not edit. {w} x {h}, {len(palette)} colours. */",
        '#include "lvgl.h"',
        f"static const uint8_t {name}_map[] = {{",
        *rows,
        "};",
        f"const lv_image_dsc_t asset_{name} = {{",
        f"    .header = {{ .magic = LV_IMAGE_HEADER_MAGIC, .cf = LV_COLOR_FORMAT_I8, .flags = 0, .w = {w}, .h = {h}, .stride = {w} }},",
        f"    .data_size = sizeof({name}_map),",
        f"    .data = {name}_map,",
        "};",
        "",
    ]
    with open(out_path, "w") as f:
        f.write("\n".join(text))
    print(f"bake_image: {name} {w}x{h}, {len(palette)} colours, {len(data)} bytes")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    bake(sys.argv[1], sys.argv[2], sys.argv[3])
