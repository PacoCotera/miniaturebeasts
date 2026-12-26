// The pictures of the Riding page (ui/riding.mjs), by kind: her own at the left of the page, and the small one in each of the places
// "also riding". The Loika's is her stand pose of the faces' pack (the watch view's cut, 150 px at 2x), cut to what it draws; every
// other kind's is its idle walk frame at 4x, nearest, cut the same way. The small ones are the field guide's idle pictures at 1x.
// A kind the pack has no frames of has null: the page leaves that picture out.
import { CREATURE_ROWS, CREATURE_SIZE, creature_row_get, CREATURE_ROW_FIRST, CREATURE_ROW_FRAMES } from './data/creatures.mjs';
import { FACE_CUT } from './data/day.mjs';
import { POSE_STAND } from './data/watch.mjs';
import { SP_LOIKA } from './data/species.mjs';
import { platform_image } from './platform/browser.mjs';
import { guide_images } from './main-faces.mjs';

const WALK_SCALE = 4;

// The picture bgra (width x height, alpha a byte) cut to the rows and columns that draw, each pixel scale x scale, as an image
// in the module's memory with its size: { dsc, width, height }.
export function bgra_cut(module, bgra, width, height, scale) {
  let left = width; let top = height; let right = -1; let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (bgra[(y * width + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;
  const wide = (right - left + 1) * scale;
  const high = (bottom - top + 1) * scale;
  const out = new Uint8Array(wide * high * 4);
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const from = ((top + Math.floor(y / scale)) * width + left + Math.floor(x / scale)) * 4;
      out.set(bgra.subarray(from, from + 4), (y * wide + x) * 4);
    }
  }
  return { dsc: platform_image(module, wide, high, out), width: wide, height: high };
}

// A walk frame of palette numbers (0 clear) as bgra.
function frame_bgra(pixels, palette) {
  const bytes = new Uint8Array(pixels.length * 4);
  for (let i = 0; i < pixels.length; i++) {
    const colour = pixels[i];
    if (colour === 0) continue;
    bytes[i * 4] = palette[colour * 3 + 2];
    bytes[i * 4 + 1] = palette[colour * 3 + 1];
    bytes[i * 4 + 2] = palette[colour * 3];
    bytes[i * 4 + 3] = 255;
  }
  return bytes;
}

// module: the LVGL module; loaded: the realm and the art files. Returns { her, young }, each a list by kind.
export function riding_images(module, loaded) {
  const art = loaded.art;
  const her = [];
  for (let kind = 0; kind < CREATURE_ROWS; kind++) {
    if (kind === SP_LOIKA) { her.push(bgra_cut(module, loaded.faces.cut[POSE_STAND], FACE_CUT, FACE_CUT, 1)); continue; }
    if (creature_row_get(art.creature_rows, kind, CREATURE_ROW_FRAMES) === 0) { her.push(null); continue; }
    const first = creature_row_get(art.creature_rows, kind, CREATURE_ROW_FIRST);
    her.push(bgra_cut(module, frame_bgra(art.creature_frames[first], art.palette), CREATURE_SIZE, CREATURE_SIZE, WALK_SCALE));
  }
  const small = (image) => (image === null ? null : { dsc: image.dsc, width: CREATURE_SIZE, height: CREATURE_SIZE });
  const young = guide_images(module, art).map(small);
  return { her, young };
}
