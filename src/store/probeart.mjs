// The reader of baked/probe-art.json (parity/bake-probe-art.py): the Probe's sign tiles, her cut on her page and the six pictures of the part of day, as 32-bit pictures in the order of data/probe-tiles.mjs
// PIECE_NAME. The bytes come in from the caller; a bad file comes back as an error code, not a throw (same shape as store/hudart.mjs).
import { PIECE_COUNT, PIECE_NAME } from '../data/probe-tiles.mjs';
import { PROBE_ENTRY_ICON, PROBE_ICONS, PROBE_ICON_SIZE, PROBE_ENTRIES } from '../data/probe.mjs';
import { PACK_PROBE } from '../data/pack-file.mjs';
import { piece_bgra } from './hudart.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra as piece_bgra_of } from './piece.mjs';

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

// The same from the pack (baked/pack/probe.pack), pieces and icons both: bytes is the file. Returns { err, w, h, bgra, icon }: w, h and
// bgra as probeart_load makes them, icon[PROBE_ICON_*] the menus' icons as probeicons_load makes them.
export function probeart_from_pack(bytes) {
  const out = { err: PACK_OK, w: new Int32Array(PIECE_COUNT), h: new Int32Array(PIECE_COUNT), bgra: [], icon: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_PROBE, PROBE_ENTRIES, pack);
  for (let i = 0; i < PIECE_COUNT && out.err === PACK_OK; i++) {
    const piece = piece_bgra_of(pack, 2 * i, 0, 0);
    if (piece === null) { out.err = PACK_ERR_PICTURE; break; }
    out.w[i] = piece.w;
    out.h[i] = piece.h;
    out.bgra.push(piece.bgra);
  }
  for (let k = 0; k < PROBE_ICONS && out.err === PACK_OK; k++) {
    const icon = pack_pic_of(pack, PROBE_ENTRY_ICON + k, PROBE_ICON_SIZE, PROBE_ICON_SIZE);
    if (icon === null) out.err = PACK_ERR_PICTURE;
    out.icon.push(icon);
  }
  return out;
}
