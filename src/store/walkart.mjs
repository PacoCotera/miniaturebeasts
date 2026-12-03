// The reader of baked/walk-art.json: the 256-colour palette the place's pictures are drawn in, the explorer's frames, the bush (full and bare, plain and mirrored) and the fruit carried.
// The bytes come in from the caller. A bad file comes back as an error code, not a throw (same shape as store/baked.mjs).
import {
  PAWN_FRAMES, PAWN_SIZE, BUSH_W, BUSH_H, FRUIT_W, FRUIT_H, WALK_ENTRY_PALETTE, WALK_ENTRY_PAWN, WALK_ENTRY_BUSH, WALK_ENTRY_BUSH_MIRROR,
  WALK_ENTRY_FRUIT, WALK_ENTRIES,
} from '../data/walk.mjs';
import { PACK_WALK } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

export const WALKART_OK = 0;
const WALKART_ERR_FORMAT = 1;
const WALKART_ERR_SIZE = 2;

// rec: the parsed JSON. Returns { err, art }: art.palette is 256 x (red, green, blue) bytes; art.pawn is PAWN_FRAMES pictures of PAWN_SIZE x PAWN_SIZE palette numbers; art.bush_full, bush_bare,
// bush_full_m, bush_bare_m are BUSH_W x BUSH_H; art.bush_mirror[n] is 1 where the bush of id b<n> stands mirrored; art.fruit is FRUIT_W x FRUIT_H.
export function walkart_load(rec) {
  const out = { err: WALKART_OK, art: null };
  if (!rec || rec.format !== 1) { out.err = WALKART_ERR_FORMAT; return out; }
  if (!rec.palette || rec.palette.length !== 256 || !rec.pawn || rec.pawn.frames.length !== PAWN_FRAMES) { out.err = WALKART_ERR_SIZE; return out; }
  const palette = new Uint8Array(768);
  for (let i = 0; i < 256; i++) {
    palette[i * 3] = (rec.palette[i] >> 16) & 255;
    palette[i * 3 + 1] = (rec.palette[i] >> 8) & 255;
    palette[i * 3 + 2] = rec.palette[i] & 255;
  }
  const pawn = [];
  for (let f = 0; f < PAWN_FRAMES; f++) {
    if (rec.pawn.frames[f].length !== PAWN_SIZE * PAWN_SIZE) { out.err = WALKART_ERR_SIZE; return out; }
    pawn.push(Uint8Array.from(rec.pawn.frames[f]));
  }
  const b = rec.bush;
  const bn = BUSH_W * BUSH_H;
  if (!b || b.w !== BUSH_W || b.h !== BUSH_H || b.full.length !== bn || b.bare.length !== bn || b.full_m.length !== bn || b.bare_m.length !== bn) { out.err = WALKART_ERR_SIZE; return out; }
  if (!rec.fruit || rec.fruit.w !== FRUIT_W || rec.fruit.h !== FRUIT_H || rec.fruit.pixels.length !== FRUIT_W * FRUIT_H || !rec.bush_mirror) { out.err = WALKART_ERR_SIZE; return out; }
  out.art = {
    palette, pawn, bush_full: Uint8Array.from(b.full), bush_bare: Uint8Array.from(b.bare), bush_full_m: Uint8Array.from(b.full_m), bush_bare_m: Uint8Array.from(b.bare_m),
    bush_mirror: Uint8Array.from(rec.bush_mirror), fruit: Uint8Array.from(rec.fruit.pixels),
    loika: null, loika_top: 0, loika_dusk: null, loika_night: null,   // the wild Loikas' pictures come from baked/creature-art.json (main-load.mjs puts them here)
  };
  return out;
}

// The pictures of the pack's entries from `first`, `n` of them, each w x h, or null when one is not.
function pictures_of(pack, first, n, w, h) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const pic = pack_pic_of(pack, first + i, w, h);
    if (pic === null) return null;
    list.push(pic.pixels);
  }
  return list;
}

// The same from the pack (baked/pack/walk.pack): bytes is the file. Returns { err, art } as walkart_load does.
export function walkart_from_pack(bytes) {
  const out = { err: PACK_OK, art: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_WALK, WALK_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const colours = pack_table_of(pack, WALK_ENTRY_PALETTE, 256);
  const pawn = pictures_of(pack, WALK_ENTRY_PAWN, PAWN_FRAMES, PAWN_SIZE, PAWN_SIZE);
  const bush = pictures_of(pack, WALK_ENTRY_BUSH, 4, BUSH_W, BUSH_H);
  const mirror = pack_table(pack, WALK_ENTRY_BUSH_MIRROR);
  const fruit = pack_pic_of(pack, WALK_ENTRY_FRUIT, FRUIT_W, FRUIT_H);
  if (colours === null || pawn === null || bush === null || mirror === null || fruit === null) { out.err = PACK_ERR_PICTURE; return out; }
  const palette = new Uint8Array(768);
  for (let i = 0; i < 256; i++) {
    palette[i * 3] = (colours[i] >>> 16) & 255;
    palette[i * 3 + 1] = (colours[i] >>> 8) & 255;
    palette[i * 3 + 2] = colours[i] & 255;
  }
  out.art = {
    palette, pawn, bush_full: bush[0], bush_bare: bush[1], bush_full_m: bush[2], bush_bare_m: bush[3], bush_mirror: mirror,
    fruit: fruit.pixels, loika: null, loika_top: 0, loika_dusk: null, loika_night: null,
  };
  return out;
}
