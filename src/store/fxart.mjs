// The reader of the effects' pack (baked/pack/fx.pack): the find glint, the three supplies' icons (Energy, Data, Essence: the order of
// data/hold.mjs MAT_*) and the pixel desk's marks over a wild one (the five bubbles, the wet drop, the settle's two pips) as palette
// numbers of the walk art's palette, FX_NOTHING for a clear pixel, and the carry ring's frames as the lit pixels of each (data/ring.mjs). A bad file comes
// back as a code (store/pack.mjs), not a throw.
import { MAT_COUNT } from '../data/hold.mjs';
import {
  FX_ENTRY_GLINT, FX_ENTRY_ICON, FX_ENTRY_BUBBLE, FX_ENTRY_DROP, FX_ENTRY_PIP_ON, FX_ENTRY_PIP_OFF, FX_ENTRY_RING, FX_ENTRIES, BUBBLE_N,
} from '../data/effects.mjs';
import { RING_ENTRIES } from '../data/ring.mjs';
import { PACK_FX } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// bytes: the file. Returns { err, glint, icon, bubble, drop, pip_on, pip_off, ring }; each picture is a { width, height, dx, dy, pixels },
// icon[k] and bubble[k] are lists of them (bubble by data/effects.mjs BUBBLE_*); ring[k] is the lit pixels of the ring's frame k (the
// radius's calm pictures, then its heard one: data/ring.mjs).
export function fxart_load(bytes) {
  const out = { err: PACK_OK, glint: null, icon: [], bubble: [], drop: null, pip_on: null, pip_off: null, ring: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_FX, FX_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  out.glint = pack_pic_of(pack, FX_ENTRY_GLINT, 0, 0);
  for (let k = 0; k < MAT_COUNT; k++) out.icon.push(pack_pic_of(pack, FX_ENTRY_ICON + k, 0, 0));
  for (let k = 0; k < BUBBLE_N; k++) out.bubble.push(pack_pic_of(pack, FX_ENTRY_BUBBLE + k, 0, 0));
  out.drop = pack_pic_of(pack, FX_ENTRY_DROP, 0, 0);
  out.pip_on = pack_pic_of(pack, FX_ENTRY_PIP_ON, 0, 0);
  out.pip_off = pack_pic_of(pack, FX_ENTRY_PIP_OFF, 0, 0);
  for (let k = 0; k < RING_ENTRIES; k++) out.ring.push(pack_table(pack, FX_ENTRY_RING + k));
  const pictures = [out.glint, out.drop, out.pip_on, out.pip_off, ...out.icon, ...out.bubble];
  if (pictures.includes(null) || out.ring.includes(null)) out.err = PACK_ERR_PICTURE;
  return out;
}
