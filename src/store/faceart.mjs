// The reader of the faces' pack (baked/pack/faces.pack): the six part-of-day pictures (14 x 14 for the top bar of the Case and the Log, 28
// x 28 for the Log's margin) and the Log's 48 x 48 sketch of a met Loika, as 32-bit pictures (blue, green, red, alpha a byte each, the
// order LVGL's ARGB8888 reads them in) with the clear pixels clear. The bytes come in from the caller. A bad file comes back as a code
// (store/pack.mjs), not a throw.
import { DAY_PART_N, FACE_ENTRY_DAY, FACE_ENTRY_SKETCH, FACE_ENTRIES, FACE_DAY_ONE, FACE_DAY_TWO, FACE_SKETCH } from '../data/day.mjs';
import { PACK_FACES } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra } from './piece.mjs';

// bytes: the file. Returns { err, one, two, sketch }: one[part] and two[part] are the part-of-day pictures (DAY_PART_N of them) as bytes,
// sketch the Loika's.
export function faceart_load(bytes) {
  const out = { err: PACK_OK, one: [], two: [], sketch: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_FACES, FACE_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const pieces = [];
  for (let i = 0; i < DAY_PART_N; i++) {
    pieces.push(
      piece_bgra(pack, FACE_ENTRY_DAY + 4 * i, FACE_DAY_ONE, FACE_DAY_ONE),
      piece_bgra(pack, FACE_ENTRY_DAY + 4 * i + 2, FACE_DAY_TWO, FACE_DAY_TWO)
    );
  }
  const sketch = piece_bgra(pack, FACE_ENTRY_SKETCH, FACE_SKETCH, FACE_SKETCH);
  if (pieces.includes(null) || sketch === null) { out.err = PACK_ERR_PICTURE; return out; }
  for (let i = 0; i < DAY_PART_N; i++) {
    out.one.push(pieces[2 * i].bgra);
    out.two.push(pieces[2 * i + 1].bgra);
  }
  out.sketch = sketch.bgra;
  return out;
}
