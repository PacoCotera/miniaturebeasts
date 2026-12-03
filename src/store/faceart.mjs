// The reader of baked/face-art.json: the six part-of-day pictures (14 x 14 for the top bar of the Case and the Log, 28 x 28 for the Log's margin) and the Log's 48 x 48 sketch of a met Loika, as 32-bit pictures
// (blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in) with the clear pixels clear. The bytes come in from the caller. A bad file comes back as an error code, not a throw.
import {
  DAY_PART_N, FACE_ENTRY_DAY, FACE_ENTRY_SKETCH, FACE_ENTRIES, FACE_DAY_ONE as DAY_ONE, FACE_DAY_TWO as DAY_TWO, FACE_SKETCH as SKETCH,
} from '../data/day.mjs';
import { PACK_FACES } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra } from './piece.mjs';

export const FACEART_OK = 0;
const FACEART_ERR_FORMAT = 1;
const FACEART_ERR_PIECE = 2;
const FACE_DAY_ONE = 14;
const FACE_DAY_TWO = 28;
const FACE_SKETCH = 48;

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

// The same from the pack (baked/pack/faces.pack): bytes is the file. Returns { err, one, two, sketch } as faceart_load does.
export function faceart_from_pack(bytes) {
  const out = { err: PACK_OK, one: [], two: [], sketch: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_FACES, FACE_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  for (let i = 0; i < DAY_PART_N; i++) {
    out.one.push(piece_bgra(pack, FACE_ENTRY_DAY + 4 * i, DAY_ONE, DAY_ONE));
    out.two.push(piece_bgra(pack, FACE_ENTRY_DAY + 4 * i + 2, DAY_TWO, DAY_TWO));
  }
  out.sketch = piece_bgra(pack, FACE_ENTRY_SKETCH, SKETCH, SKETCH);
  if (out.one.includes(null) || out.two.includes(null) || out.sketch === null) { out.err = PACK_ERR_PICTURE; return out; }
  out.one = out.one.map((p) => p.bgra);
  out.two = out.two.map((p) => p.bgra);
  out.sketch = out.sketch.bgra;
  return out;
}
