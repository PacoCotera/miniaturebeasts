// A coloured picture of a pack as the bytes LVGL shows (the order its ARGB8888 reads them in: blue, green, red, alpha a byte each). The
// pack holds the picture as colour numbers at entry `id` and its colours as 0xAARRGGBB at `id + 1`; this is the one place they are made
// into 4 bytes a pixel (the HUD, the day strip, the faces, the Probe's pieces and the wind marks).
import { pack_pic_of, pack_table } from './pack.mjs';

// The picture at entry `id` of the pack as { width, height, bgra } (a Uint8Array of w * h * 4 bytes), or null when it is not a picture of w x h
// (0 where any size will do) or has no colours after it.
export function piece_bgra(pack, id, width, height) {
  const pic = pack_pic_of(pack, id, width, height);
  const colours = pack_table(pack, id + 1);
  if (pic === null || colours === null) return null;
  const bgra = new Uint8Array(pic.width * pic.height * 4);
  for (let k = 0; k < pic.pixels.length; k++) {
    const colour = colours[pic.pixels[k]];
    bgra[k * 4] = colour & 255;
    bgra[k * 4 + 1] = (colour >>> 8) & 255;
    bgra[k * 4 + 2] = (colour >>> 16) & 255;
    bgra[k * 4 + 3] = (colour >>> 24) & 255;
  }
  return { width: pic.width, height: pic.height, bgra };
}
