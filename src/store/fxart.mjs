// The reader of the effects' pack (baked/pack/fx.pack): the find glint, the three supplies' icons (Energy, Data, Essence: the order of
// data/hold.mjs MAT_*) and the pixel desk's marks over a wild one (the five bubbles, the wet drop, the settle's two pips) as palette
// numbers of the walk art's palette, FX_NOTHING for a clear pixel. A bad file comes back as a code (store/pack.mjs), not a throw.
import { MAT_COUNT } from '../data/hold.mjs';
import {
  FX_ENTRY_GLINT, FX_ENTRY_ICON, FX_ENTRY_BUBBLE, FX_ENTRY_DROP, FX_ENTRY_PIP_ON, FX_ENTRY_PIP_OFF, FX_ENTRIES, BUBBLE_N,
} from '../data/effects.mjs';
import { PACK_FX } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// bytes: the file. Returns { err, glint, icon, bubble, drop, pip_on, pip_off }; each picture is a { width, height, dx, dy, pixels },
// icon[k] and bubble[k] are lists of them (bubble by data/effects.mjs BUBBLE_*).
export function fxart_load(bytes) {
  const out = { err: PACK_OK, glint: null, icon: [], bubble: [], drop: null, pip_on: null, pip_off: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_FX, FX_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  out.glint = pack_pic_of(pack, FX_ENTRY_GLINT, 0, 0);
  for (let k = 0; k < MAT_COUNT; k++) out.icon.push(pack_pic_of(pack, FX_ENTRY_ICON + k, 0, 0));
  for (let k = 0; k < BUBBLE_N; k++) out.bubble.push(pack_pic_of(pack, FX_ENTRY_BUBBLE + k, 0, 0));
  out.drop = pack_pic_of(pack, FX_ENTRY_DROP, 0, 0);
  out.pip_on = pack_pic_of(pack, FX_ENTRY_PIP_ON, 0, 0);
  out.pip_off = pack_pic_of(pack, FX_ENTRY_PIP_OFF, 0, 0);
  const pictures = [out.glint, out.drop, out.pip_on, out.pip_off, ...out.icon, ...out.bubble];
  if (pictures.includes(null)) out.err = PACK_ERR_PICTURE;
  return out;
}
