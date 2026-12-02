// The reader of baked/face-art.json: the six part-of-day pictures (14 x 14 for the top bar of the Case and the Log, 28 x 28 for the Log's margin) and the Log's 48 x 48 sketch of a met Loika, as 32-bit pictures
// (blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in) with the clear pixels clear. The bytes come in from the caller. A bad file comes back as an error code, not a throw.
import { DAY_PART_N } from '../data/day.mjs';

export const FACEART_OK = 0;
export const FACEART_ERR_FORMAT = 1;
export const FACEART_ERR_PIECE = 2;
export const FACE_DAY_ONE = 14;
export const FACE_DAY_TWO = 28;
export const FACE_SKETCH = 48;

// One piece { w, h, colours (0xAARRGGBB), px } as bytes, or null when it is not the size wanted.
function piece_read(p, size) {
  if (!p || p.w !== size || p.h !== size || p.px.length !== size * size) return null;
  const bytes = new Uint8Array(size * size * 4);
  for (let k = 0; k < p.px.length; k++) {
    const c = p.colours[p.px[k]];
    bytes[k * 4] = c & 255;
    bytes[k * 4 + 1] = (c >>> 8) & 255;
    bytes[k * 4 + 2] = (c >>> 16) & 255;
    bytes[k * 4 + 3] = (c >>> 24) & 255;
  }
  return bytes;
}

// rec: the parsed JSON. Returns { err, one, two, sketch }: one[part] and two[part] are the part-of-day pictures (DAY_PART_N of them), sketch the Loika's.
export function faceart_load(rec) {
  const out = { err: FACEART_OK, one: [], two: [], sketch: null };
  if (!rec || rec.format !== 1 || !rec.day || rec.day.length !== DAY_PART_N) { out.err = FACEART_ERR_FORMAT; return out; }
  for (let i = 0; i < DAY_PART_N; i++) {
    const one = piece_read(rec.day[i].one, FACE_DAY_ONE);
    const two = piece_read(rec.day[i].two, FACE_DAY_TWO);
    if (!one || !two) { out.err = FACEART_ERR_PIECE; return out; }
    out.one.push(one);
    out.two.push(two);
  }
  out.sketch = piece_read(rec.sketch, FACE_SKETCH);
  if (out.sketch === null) out.err = FACEART_ERR_PIECE;
  return out;
}
