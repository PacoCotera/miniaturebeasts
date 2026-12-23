// The reader of the Probe's pack (baked/pack/probe.pack, parity/bake-probe-art.py and bake-probe-icons.mjs): the Probe's sign tiles, her
// cut on her page and the six pictures of the part of day, as 32-bit pictures in the order of data/probe-tiles.mjs PIECE_NAME; and the
// menus' icons (28 x 28, palette numbers of the walk art's palette, 0 where nothing is drawn). The bytes come in from the caller; a bad
// file comes back as a code (store/pack.mjs), not a throw.
import { PIECE_COUNT } from '../data/probe-tiles.mjs';
import {
  PROBE_ENTRY_ICON, PROBE_ICONS, PROBE_ICON_SIZE, PROBE_ENTRY_PAW, PROBE_PAW_SIZE, PROBE_ENTRY_HAUNT, PROBE_HAUNTS,
  PROBE_HAUNT_SIZE, PROBE_ENTRY_HER_UNTUVA, PROBE_ENTRY_HER_TUIKIS, PROBE_ENTRY_HER_PEPLOS, PROBE_ENTRY_HER_RUPAR, PROBE_ENTRY_HER_AZKON,
  PROBE_ENTRY_HER_WICKLE, PROBE_ENTRY_HER_TULIKO, PROBE_HER_W, PROBE_HER_H, PROBE_ENTRIES,
} from '../data/probe.mjs';
import { PACK_PROBE } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra } from './piece.mjs';

// bytes: the file. Returns { err, widths, heights, bgra, icon }: a width and a height for each piece, bgra a Uint8Array of width * height *
// 4 bytes (blue, green, red, alpha) for each; icon[PROBE_ICON_*] the menus' icons, each { width, height, dx, dy, pixels } (the last three
// are the sealed screen's menu rows); paw the paw of a row of "where she keeps", 18 x 18 in the same form; haunt the haunt card's six
// place pictures, 52 x 52 as { width, height, bgra }, by the haunt's kind less 1;
// her_untuva an Untuva's page picture, 96 x 88 in the same form; her_tuikis a Tuikis's; her_peplos a Peplos's;
// her_rupar a Rupar's; her_azkon an Azkon's; her_wickle a Wickle's; her_tuliko a Tuliko's.
export function probeart_load(bytes) {
  const out = {
    err: PACK_OK, widths: new Int32Array(PIECE_COUNT), heights: new Int32Array(PIECE_COUNT), bgra: [], icon: [], paw: null, haunt: [],
    her_untuva: null, her_tuikis: null, her_peplos: null, her_rupar: null, her_azkon: null, her_wickle: null, her_tuliko: null,
  };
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
  if (out.err === PACK_OK) out.err = paw_load(pack, out) || haunts_load(pack, out.haunt) || her_load(pack, out);
  return out;
}

// The haunt card's place pictures into `haunt`; a code for the first that is no picture of its size.
function haunts_load(pack, haunt) {
  for (let k = 0; k < PROBE_HAUNTS; k++) {
    const place = piece_bgra(pack, PROBE_ENTRY_HAUNT + 2 * k, PROBE_HAUNT_SIZE, PROBE_HAUNT_SIZE);
    if (place === null) return PACK_ERR_PICTURE;
    haunt.push(place);
  }
  return PACK_OK;
}

// The paw of a row of "where she keeps" into `out`; a code when it is no picture of its size.
function paw_load(pack, out) {
  out.paw = pack_pic_of(pack, PROBE_ENTRY_PAW, PROBE_PAW_SIZE, PROBE_PAW_SIZE);
  return out.paw === null ? PACK_ERR_PICTURE : PACK_OK;
}

// The page pictures of the seven kinds into `out`; a code when one is no picture of its size.
function her_load(pack, out) {
  out.her_untuva = piece_bgra(pack, PROBE_ENTRY_HER_UNTUVA, PROBE_HER_W, PROBE_HER_H);
  out.her_tuikis = piece_bgra(pack, PROBE_ENTRY_HER_TUIKIS, PROBE_HER_W, PROBE_HER_H);
  out.her_peplos = piece_bgra(pack, PROBE_ENTRY_HER_PEPLOS, PROBE_HER_W, PROBE_HER_H);
  out.her_rupar = piece_bgra(pack, PROBE_ENTRY_HER_RUPAR, PROBE_HER_W, PROBE_HER_H);
  out.her_azkon = piece_bgra(pack, PROBE_ENTRY_HER_AZKON, PROBE_HER_W, PROBE_HER_H);
  out.her_wickle = piece_bgra(pack, PROBE_ENTRY_HER_WICKLE, PROBE_HER_W, PROBE_HER_H);
  out.her_tuliko = piece_bgra(pack, PROBE_ENTRY_HER_TULIKO, PROBE_HER_W, PROBE_HER_H);
  const all = [out.her_untuva, out.her_tuikis, out.her_peplos, out.her_rupar, out.her_azkon, out.her_wickle, out.her_tuliko];
  return all.includes(null) ? PACK_ERR_PICTURE : PACK_OK;
}
