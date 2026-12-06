// The reader of the hold art's pack (baked/pack/hold.pack): the slab's picture and the pods' (one for each shell, at 1x in a place and
// 2x in the Case's cradle), as palette numbers of the walk art's palette. The bytes come in from the caller. A bad file comes back as
// a code (store/pack.mjs), not a throw.
import {
  POD_SHELL_COUNT, SLAB_W, SLAB_H, HOLD_ENTRY_SLAB, HOLD_ENTRY_POD, HOLD_ENTRY_CRATE_LID, HOLD_ENTRY_CRATE_ICON, HOLD_ENTRY_ICON_SEND,
  HOLD_ENTRY_ICON_CARGO, HOLD_ENTRY_ICON_LOG, HOLD_ENTRIES,
} from '../data/hold.mjs';
import { PACK_HOLD } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// The pods of the pack, one at 1x and one at 2x for each shell, into art; false when a pod is missing or the 2x one is not twice the 1x.
function pods_read(pack, art) {
  for (let shell = 0; shell <= POD_SHELL_COUNT; shell++) {
    const one = pack_pic_of(pack, HOLD_ENTRY_POD + 2 * shell, 0, 0);
    const two = pack_pic_of(pack, HOLD_ENTRY_POD + 2 * shell + 1, 0, 0);
    if (one === null || two === null || two.width !== one.width * 2 || two.height !== one.height * 2) return false;
    art.pod_one.push(one);
    art.pod_two.push(two);
  }
  return true;
}

// bytes: the file. Returns { err, art }: art.slab is one picture { width, height, dx, dy, pixels }; art.pod_one[s] and art.pod_two[s] are
// the pictures of shell s, s in 0 .. POD_SHELL_COUNT (the last is the default shell); art.crate_lid and art.crate_icon are the sealed
// crate's, art.icon_send, art.icon_cargo and art.icon_log the field menu's and the Log's.
export function holdart_load(bytes) {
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
