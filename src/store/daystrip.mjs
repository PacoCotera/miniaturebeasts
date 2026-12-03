// The reader of baked/day-strip.json (parity/bake-daystrip.mjs): the pictures of the top bar's day strip as 32-bit pictures (blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in).
// The bytes come in from the caller. A bad file comes back as an error code, not a throw (same shape as store/hudart.mjs).
import { DAY_PART_N, STRIP_LIGHT_PER_PX } from '../data/day.mjs';

const STRIP_N = DAY_PART_N * STRIP_LIGHT_PER_PX;

export const DAYSTRIP_OK = 0;
export const DAYSTRIP_ERR_FORMAT = 1;
export const DAYSTRIP_ERR_PIECE = 2;

function bgra_of(p) {
  const bytes = new Uint8Array(p.w * p.h * 4);
  for (let k = 0; k < p.px.length; k++) {
    if (p.px[k] === 0) continue;   // colour 0 is transparent: the four bytes stay 0
    const c = p.colours[p.px[k]];
    bytes[k * 4] = c & 255;
    bytes[k * 4 + 1] = (c >> 8) & 255;
    bytes[k * 4 + 2] = (c >> 16) & 255;
    bytes[k * 4 + 3] = 255;
  }
  return { w: p.w, h: p.h, bgra: bytes };
}

function piece_ok(p) {
  return !!p && p.px && p.px.length === p.w * p.h;
}

// rec: the parsed JSON. Returns { err, frame, overlay, strips }: each { w, h, bgra }; strips has one for each part of day and light of its
// pixel (part * 3 + light spent mod 3).
export function daystrip_load(rec) {
  const out = { err: DAYSTRIP_OK, frame: null, overlay: null, strips: [] };
  if (!rec || rec.format !== 1) { out.err = DAYSTRIP_ERR_FORMAT; return out; }
  if (!piece_ok(rec.frame) || !piece_ok(rec.overlay) || !rec.strips || rec.strips.length !== STRIP_N) { out.err = DAYSTRIP_ERR_PIECE; return out; }
  out.frame = bgra_of(rec.frame);
  out.overlay = bgra_of(rec.overlay);
  for (let i = 0; i < STRIP_N; i++) {
    if (!piece_ok(rec.strips[i])) { out.err = DAYSTRIP_ERR_PIECE; return out; }
    out.strips.push(bgra_of(rec.strips[i]));
  }
  return out;
}
