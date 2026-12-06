// The reader of the day strip's pack (baked/pack/daystrip.pack, parity/bake-daystrip.mjs): the pictures of the top bar's day strip as
// 32-bit pictures (blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in). The bytes come in from the caller. A bad
// file comes back as a code (store/pack.mjs), not a throw.
import {
  DAY_PART_N, STRIP_LIGHT_PER_PX, DAYSTRIP_ENTRY_FRAME, DAYSTRIP_ENTRY_OVERLAY, DAYSTRIP_ENTRY_STRIP,
} from '../data/day.mjs';
import { PACK_DAYSTRIP } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra } from './piece.mjs';

const STRIP_N = DAY_PART_N * STRIP_LIGHT_PER_PX;

// bytes: the file. Returns { err, frame, overlay, strips }: each { width, height, bgra }; strips has one for each part of day and light of
// its pixel (part * 3 + light spent mod 3).
export function daystrip_load(bytes) {
  const out = { err: PACK_OK, frame: null, overlay: null, strips: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_DAYSTRIP, DAYSTRIP_ENTRY_STRIP + 2 * STRIP_N, pack);
  if (out.err !== PACK_OK) return out;
  out.frame = piece_bgra(pack, DAYSTRIP_ENTRY_FRAME, 0, 0);
  out.overlay = piece_bgra(pack, DAYSTRIP_ENTRY_OVERLAY, 0, 0);
  for (let i = 0; i < STRIP_N; i++) out.strips.push(piece_bgra(pack, DAYSTRIP_ENTRY_STRIP + 2 * i, 0, 0));
  if (out.frame === null || out.overlay === null || out.strips.includes(null)) out.err = PACK_ERR_PICTURE;
  return out;
}
