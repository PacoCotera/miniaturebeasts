// The reader of the tile set's pack (baked/pack/tiles.pack, docs/art-format.md): the palette, the two atlases, one table for each thing the
// game reads of a sprite, where each tile's frame is, the three light tables the draw reads and the walk table. The bytes come in from the
// caller; a bad file comes back as a code (store/pack.mjs), never a throw. Every table is a typed array over the file's own bytes.
import {
  TILES_ENTRY_PALETTE, TILES_ENTRY_ATLAS, TILES_ENTRY_SPRITE_ATLAS, TILES_ENTRY_SPRITE_W, TILES_ENTRY_SPRITE_H, TILES_ENTRY_SPRITE_AX,
  TILES_ENTRY_SPRITE_AY, TILES_ENTRY_SPRITE_AT, TILES_ENTRY_SPRITE_CROWN, TILES_ENTRY_SPRITE_FAM, TILES_ENTRY_SPRITE_FLAG,
  TILES_ENTRY_TILE_AT, TILES_ENTRY_DARK, TILES_ENTRY_VEIL, TILES_ENTRY_BLOCKED, TILES_ENTRY_FADE, TILES_ENTRIES, TILES_PALETTE_N,
  TILES_SPRITE_N, TILES_TILE_N, TILES_BLOCKED_N, TILES_ATLAS_BYTES, TILES_SPRITE_ATLAS_BYTES,
} from '../data/tileset.mjs';
import { PACK_TILES } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// What a table of the pack is called in the set, and how many numbers it holds: one row each, in the order of the entries.
const TABLES = [
  ['palette', TILES_ENTRY_PALETTE, TILES_PALETTE_N], ['atlas', TILES_ENTRY_ATLAS, TILES_ATLAS_BYTES],
  ['sprite_atlas', TILES_ENTRY_SPRITE_ATLAS, TILES_SPRITE_ATLAS_BYTES], ['sprite_w', TILES_ENTRY_SPRITE_W, TILES_SPRITE_N],
  ['sprite_h', TILES_ENTRY_SPRITE_H, TILES_SPRITE_N], ['sprite_ax', TILES_ENTRY_SPRITE_AX, TILES_SPRITE_N],
  ['sprite_ay', TILES_ENTRY_SPRITE_AY, TILES_SPRITE_N], ['sprite_at', TILES_ENTRY_SPRITE_AT, TILES_SPRITE_N],
  ['sprite_crown', TILES_ENTRY_SPRITE_CROWN, TILES_SPRITE_N], ['sprite_fam', TILES_ENTRY_SPRITE_FAM, TILES_SPRITE_N],
  ['sprite_flag', TILES_ENTRY_SPRITE_FLAG, TILES_SPRITE_N], ['tile_at', TILES_ENTRY_TILE_AT, TILES_TILE_N], ['dark', TILES_ENTRY_DARK, 256],
  ['veil', TILES_ENTRY_VEIL, 256], ['blocked', TILES_ENTRY_BLOCKED, TILES_BLOCKED_N],
  ['fade', TILES_ENTRY_FADE, 256],
];

// bytes: the file. Returns { err, set }: set.palette (0xRRGGBB), set.atlas and set.sprite_atlas (bytes), set.sprite_w, sprite_h,
// sprite_ax, sprite_ay, sprite_at, sprite_crown, sprite_fam and sprite_flag (a number a sprite), set.tile_at (a number a tile),
// set.dark, set.veil and set.fade (256 numbers each) and set.blocked (a byte a tile kind), as the pack holds them (data/tileset.mjs).
export function tiles_load(bytes) {
  const out = { err: PACK_OK, set: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_TILES, TILES_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const set = {};
  for (let i = 0; i < TABLES.length; i++) set[TABLES[i][0]] = pack_table_of(pack, TABLES[i][1], TABLES[i][2]);
  if (Object.values(set).includes(null)) { out.err = PACK_ERR_PICTURE; return out; }
  out.set = set;
  return out;
}
