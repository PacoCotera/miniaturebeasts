// The reader of baked/probe-art.json (parity/bake-probe-art.py): the Probe's sign tiles, her cut on her page and the six pictures of the part of day, as 32-bit pictures in the order of data/probe-tiles.mjs
// PIECE_NAME. The bytes come in from the caller; a bad file comes back as an error code, not a throw (same shape as store/hudart.mjs).
import { PIECE_COUNT, PIECE_NAME } from '../data/probe-tiles.mjs';
import { piece_bgra } from './hudart.mjs';

export const PROBEART_OK = 0;
const PROBEART_ERR_FORMAT = 1;
const PROBEART_ERR_PIECE = 2;

// rec: the parsed JSON. Returns { err, w, h, bgra }: a width and a height for each piece, bgra a Uint8Array of w * h * 4 bytes (blue, green, red, opaque) for each.
export function probeart_load(rec) {
  const out = { err: PROBEART_OK, w: new Int32Array(PIECE_COUNT), h: new Int32Array(PIECE_COUNT), bgra: [] };
  if (!rec || rec.format !== 1 || !rec.pieces) { out.err = PROBEART_ERR_FORMAT; return out; }
  for (let i = 0; i < PIECE_COUNT; i++) {
    const p = rec.pieces[PIECE_NAME[i]];
    const bytes = piece_bgra(p);
    if (bytes === null) { out.err = PROBEART_ERR_PIECE; return out; }
    out.w[i] = p.w;
    out.h[i] = p.h;
    out.bgra.push(bytes);
  }
  return out;
}

// The menus' icons of baked/probe-icons.json (28 x 28, palette numbers of the walk art's palette, 0 where nothing is drawn):
// { err, probe, her, map, next, riding, world }, each { w, h, dx, dy, pixels }; the last three are the sealed screen's menu rows.
export const PROBEICONS_OK = 0;
const PROBEICONS_ERR = 1;

function icon_load(rec) {
  if (!rec || rec.w !== 28 || rec.h !== 28 || rec.pixels.length !== 784) return null;
  return { w: rec.w, h: rec.h, dx: rec.dx, dy: rec.dy, pixels: Uint8Array.from(rec.pixels) };
}

const ICON_NAMES = ['probe', 'her', 'map', 'next', 'riding', 'world'];

export function probeicons_load(rec) {
  const out = { err: PROBEICONS_OK, probe: null, her: null, map: null, next: null, riding: null, world: null };
  const icons = rec && rec.format === 1 && rec.icons ? rec.icons : null;
  for (const name of ICON_NAMES) {
    out[name] = icons ? icon_load(icons[name]) : null;
    if (out[name] === null) out.err = PROBEICONS_ERR;
  }
  return out;
}
