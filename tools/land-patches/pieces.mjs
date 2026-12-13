// The art desk's signed rock-field pieces (mibi-art ledger, slots pixel/land-landmarks/*), read by sha256 and set in the map palette:
// the standing stone, the rock arch, the wind pine, the willow, the ford and the drowned stump. A file whose sha is not the signed one
// is refused. Foot: the bottom row, centred.
// The split stone is a piece of the world's picture set (sprite 21), not a file here.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { decodePng } from '../../station/places/src/png.mjs';

export const SIGNED = {
  'standing-stone': '4a759714e7486b9b645b3d95952bbda3',
  'rock-arch': '65149079feb1260156f76b29a6dccaba',
  'wind-pine': 'c25cab03e8e836d8bbb760901104d35b',
  'willow': '4a2a5bb25e60d5cb5f90afc7ee714b2f',
  'ford': 'f9de8943fe90be7872aef49202b44079',
  'drowned-stump': '277c126acbeb18f984f2eac8043450b2',
};
export const SPLIT_STONE = 21;   // sprite number in assets/tiles/tileset.json

// name -> { width, height, ax, ay, pixels: palette numbers (0 clear), worst: the largest colour gap to the palette }
export function pieces_load(pal) {
  const out = {};
  for (const [name, sha] of Object.entries(SIGNED)) {
    const bytes = readFileSync(new URL('./pieces/' + name + '.png', import.meta.url));
    if (!createHash('sha256').update(bytes).digest('hex').startsWith(sha)) throw new Error(name + ': not the signed picture');
    const im = decodePng(bytes), pixels = new Uint8Array(im.w * im.h);
    let worst = 0;
    for (let i = 0; i < pixels.length; i++) {
      if (im.data[i * 4 + 3] < 128) continue;
      let best = 1, gap = 1e9;
      for (let slot = 1; slot < 208; slot++) {
        const dist = (pal[slot * 3] - im.data[i * 4]) ** 2 + (pal[slot * 3 + 1] - im.data[i * 4 + 1]) ** 2
          + (pal[slot * 3 + 2] - im.data[i * 4 + 2]) ** 2;
        if (dist < gap) { gap = dist; best = slot; }
      }
      pixels[i] = best; worst = Math.max(worst, Math.sqrt(gap));
    }
    out[name] = { width: im.w, height: im.h, ax: im.w >> 1, ay: im.h - 1, pixels, worst };
  }
  return out;
}
