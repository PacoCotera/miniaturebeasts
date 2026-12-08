// The reader of the faces' pack (baked/pack/faces.pack): the six part-of-day pictures (14 x 14 for the top bar of the Case and the
// Log, 28 x 28 for the Log's margin), the Log's 48 x 48 sketch of a met Loika and the watch view's 300 x 300 cuts of her, as 32-bit
// pictures (blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in) with the clear pixels clear. The bytes come in
// from the caller. A bad file comes back as a code (store/pack.mjs), not a throw.
import { DAY_PART_N, FACE_ENTRY_DAY, FACE_ENTRY_SKETCH, FACE_ENTRY_CUT, FACE_CUTS, FACE_ENTRIES, FACE_DAY_ONE, FACE_DAY_TWO,
  FACE_SKETCH, FACE_CUT } from '../data/day.mjs';
import { WATCH_MASK, WATCH_MASK_STEP } from '../data/watch.mjs';
import { PACK_FACES } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra } from './piece.mjs';

// How many pixels of the WATCH_MASK_STEP square at mask pixel (mx, my) the cut draws (alpha over half).
function drawn_in(bgra, mx, my) {
  let drawn = 0;
  for (let y = 0; y < WATCH_MASK_STEP; y++) {
    for (let x = 0; x < WATCH_MASK_STEP; x++) {
      if (bgra[((my * WATCH_MASK_STEP + y) * FACE_CUT + mx * WATCH_MASK_STEP + x) * 4 + 3] > 127) drawn++;
    }
  }
  return drawn;
}

// A pose's mask for the watch strip: WATCH_MASK x WATCH_MASK, a 1 where at least half of the WATCH_MASK_STEP square of the cut's alpha is
// drawn. The cut's feet stand on one row, so the masks' feet do too.
function mask_of(bgra) {
  const mask = new Uint8Array(WATCH_MASK * WATCH_MASK);
  for (let k = 0; k < mask.length; k++) {
    if (drawn_in(bgra, k % WATCH_MASK, (k / WATCH_MASK) | 0) >= (WATCH_MASK_STEP * WATCH_MASK_STEP) >> 1) mask[k] = 1;
  }
  return mask;
}

// bytes: the file. Returns { err, one, two, sketch, cut, mask }: one[part] and two[part] are the part-of-day pictures (DAY_PART_N of
// them) as bytes, sketch the Loika's, cut[pose] the watch view's picture of each pose and mask[pose] its mask for the strip.
export function faceart_load(bytes) {
  const out = { err: PACK_OK, one: [], two: [], sketch: null, cut: [], mask: [] };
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
  const cuts = [];
  for (let pose = 0; pose < FACE_CUTS; pose++) cuts.push(piece_bgra(pack, FACE_ENTRY_CUT + 2 * pose, FACE_CUT, FACE_CUT));
  if (pieces.includes(null) || sketch === null || cuts.includes(null)) { out.err = PACK_ERR_PICTURE; return out; }
  for (let i = 0; i < DAY_PART_N; i++) {
    out.one.push(pieces[2 * i].bgra);
    out.two.push(pieces[2 * i + 1].bgra);
  }
  out.sketch = sketch.bgra;
  out.cut = cuts.map((cut) => cut.bgra);
  out.mask = out.cut.map(mask_of);
  return out;
}
