// The reader of baked/hold-art.json: the slab's picture and the pods' (one for each shell, at 1x in a place and 2x in the Case's cradle), as palette numbers of baked/walk-art.json's palette.
// The bytes come in from the caller. A bad file comes back as an error code, not a throw (same shape as store/walkart.mjs).
import {
  POD_SHELL_COUNT, SLAB_W, SLAB_H, HOLD_ENTRY_SLAB, HOLD_ENTRY_POD, HOLD_ENTRY_CRATE_LID, HOLD_ENTRY_CRATE_ICON, HOLD_ENTRY_ICON_SEND,
  HOLD_ENTRY_ICON_CARGO, HOLD_ENTRY_ICON_LOG, HOLD_ENTRIES,
} from '../data/hold.mjs';
import { PACK_HOLD } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

export const HOLDART_OK = 0;
const HOLDART_ERR_FORMAT = 1;
const HOLDART_ERR_SIZE = 2;

// A picture of the file as a record: width, height, where the page lays it in its box, and the palette numbers.
function pic_load(rec) {
  if (!rec || rec.pixels.length !== rec.w * rec.h) return null;
  return { w: rec.w, h: rec.h, dx: rec.dx, dy: rec.dy, pixels: Uint8Array.from(rec.pixels) };
}


// rec: the parsed JSON. Returns { err, art }: art.slab is one picture; art.pod_one[s] and art.pod_two[s] are the pictures of shell s, s in 0 .. POD_SHELL_COUNT (the last is the default shell).
export function holdart_load(rec) {
  const out = { err: HOLDART_OK, art: null };
  if (!rec || rec.format !== 1) { out.err = HOLDART_ERR_FORMAT; return out; }
  const slab = pic_load(rec.slab);
  if (!slab || slab.w !== SLAB_W || slab.h !== SLAB_H || !rec.pods || rec.pods.length !== POD_SHELL_COUNT + 1) { out.err = HOLDART_ERR_SIZE; return out; }
  const art = { slab, pod_one: [], pod_two: [] };
  for (let s = 0; s < rec.pods.length; s++) {
    const one = pic_load(rec.pods[s].one);
    const two = pic_load(rec.pods[s].two);
    if (!one || !two || two.w !== one.w * 2 || two.h !== one.h * 2) { out.err = HOLDART_ERR_SIZE; return out; }
    art.pod_one.push(one);
    art.pod_two.push(two);
  }
  const lid = rec.crates ? pic_load(rec.crates.lid) : null;   // the sealed crate's pictures
  const icon = rec.crates ? pic_load(rec.crates.icon) : null;
  if (!lid || !icon) { out.err = HOLDART_ERR_SIZE; return out; }
  const send = rec.icons ? pic_load(rec.icons.send) : null;   // the field menu's icons
  const cargo = rec.icons ? pic_load(rec.icons.cargo) : null;
  const log = rec.icons ? pic_load(rec.icons.log) : null;   // the Log's
  if (!send || !cargo || !log) { out.err = HOLDART_ERR_SIZE; return out; }
  art.icon_log = log;
  art.crate_lid = lid;
  art.crate_icon = icon;
  art.icon_send = send;
  art.icon_cargo = cargo;
  out.art = art;
  return out;
}

// The pods of the pack, one at 1x and one at 2x for each shell, into art; false when a pod is missing or the 2x one is not twice the 1x.
function pods_read(pack, art) {
  for (let s = 0; s <= POD_SHELL_COUNT; s++) {
    const one = pack_pic_of(pack, HOLD_ENTRY_POD + 2 * s, 0, 0);
    const two = pack_pic_of(pack, HOLD_ENTRY_POD + 2 * s + 1, 0, 0);
    if (one === null || two === null || two.w !== one.w * 2 || two.h !== one.h * 2) return false;
    art.pod_one.push(one);
    art.pod_two.push(two);
  }
  return true;
}

// The same from the pack (baked/pack/hold.pack): bytes is the file. Returns { err, art } as holdart_load does.
export function holdart_from_pack(bytes) {
  const out = { err: PACK_OK, art: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_HOLD, HOLD_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const art = { slab: pack_pic_of(pack, HOLD_ENTRY_SLAB, SLAB_W, SLAB_H), pod_one: [], pod_two: [] };
  art.crate_lid = pack_pic_of(pack, HOLD_ENTRY_CRATE_LID, 0, 0);
  art.crate_icon = pack_pic_of(pack, HOLD_ENTRY_CRATE_ICON, 0, 0);
  art.icon_send = pack_pic_of(pack, HOLD_ENTRY_ICON_SEND, 0, 0);
  art.icon_cargo = pack_pic_of(pack, HOLD_ENTRY_ICON_CARGO, 0, 0);
  art.icon_log = pack_pic_of(pack, HOLD_ENTRY_ICON_LOG, 0, 0);
  if (Object.values(art).includes(null) || !pods_read(pack, art)) { out.err = PACK_ERR_PICTURE; return out; }
  out.art = art;
  return out;
}
