// The reader of the Probe's pack (baked/pack/probe.pack, parity/bake-probe-art.py and bake-probe-icons.mjs): the Probe's sign tiles, her
// cut on her page and the six pictures of the part of day, as 32-bit pictures in the order of data/probe-tiles.mjs PIECE_NAME; and the
// menus' icons (28 x 28, palette numbers of the walk art's palette, 0 where nothing is drawn). The bytes come in from the caller; a bad
// file comes back as a code (store/pack.mjs), not a throw.
import { PIECE_COUNT } from '../data/probe-tiles.mjs';
import { PROBE_ENTRY_ICON, PROBE_ICONS, PROBE_ICON_SIZE, PROBE_ENTRY_PAW, PROBE_PAW_SIZE, PROBE_ENTRIES } from '../data/probe.mjs';
import { PACK_PROBE } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra } from './piece.mjs';

// bytes: the file. Returns { err, widths, heights, bgra, icon }: a width and a height for each piece, bgra a Uint8Array of width * height *
// 4 bytes (blue, green, red, alpha) for each; icon[PROBE_ICON_*] the menus' icons, each { width, height, dx, dy, pixels } (the last three
// are the sealed screen's menu rows); paw the paw of a row of "where she keeps", 18 x 18 in the same form.
export function probeart_load(bytes) {
  const out = { err: PACK_OK, widths: new Int32Array(PIECE_COUNT), heights: new Int32Array(PIECE_COUNT), bgra: [], icon: [], paw: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_PROBE, PROBE_ENTRIES, pack);
  for (let i = 0; i < PIECE_COUNT && out.err === PACK_OK; i++) {
    const piece = piece_bgra(pack, 2 * i, 0, 0);
    if (piece === null) { out.err = PACK_ERR_PICTURE; break; }
    out.widths[i] = piece.width;
    out.heights[i] = piece.height;
    out.bgra.push(piece.bgra);
  }
  for (let k = 0; k < PROBE_ICONS && out.err === PACK_OK; k++) {
    const icon = pack_pic_of(pack, PROBE_ENTRY_ICON + k, PROBE_ICON_SIZE, PROBE_ICON_SIZE);
    if (icon === null) out.err = PACK_ERR_PICTURE;
    out.icon.push(icon);
  }
  if (out.err === PACK_OK) {
    out.paw = pack_pic_of(pack, PROBE_ENTRY_PAW, PROBE_PAW_SIZE, PROBE_PAW_SIZE);
    if (out.paw === null) out.err = PACK_ERR_PICTURE;
  }
  return out;
}
