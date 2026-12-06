// The reader of the effects' pack (baked/pack/fx.pack): the find glint and the three supplies' icons (Energy, Data, Essence: the
// order of data/hold.mjs MAT_*) as palette numbers of the walk art's palette, FX_NOTHING for a clear pixel. A bad file comes back as
// a code (store/pack.mjs), not a throw.
import { MAT_COUNT } from '../data/hold.mjs';
import { FX_ENTRY_GLINT, FX_ENTRY_ICON, FX_ENTRIES } from '../data/effects.mjs';
import { PACK_FX } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// bytes: the file. Returns { err, glint, icon } with glint and icon[k] a { width, height, dx, dy, pixels }.
export function fxart_load(bytes) {
  const out = { err: PACK_OK, glint: null, icon: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_FX, FX_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  out.glint = pack_pic_of(pack, FX_ENTRY_GLINT, 0, 0);
  for (let k = 0; k < MAT_COUNT; k++) out.icon.push(pack_pic_of(pack, FX_ENTRY_ICON + k, 0, 0));
  if (out.glint === null || out.icon.includes(null)) out.err = PACK_ERR_PICTURE;
  return out;
}
