// The reader of the walk art's pack (baked/pack/walk.pack): the 256-colour palette the place's pictures are drawn in, the explorer's
// frames, the bush (full and bare, plain and mirrored) and the fruit carried. The bytes come in from the caller. A bad file comes back as
// a code (store/pack.mjs), not a throw.
import {
  PAWN_FRAMES, PAWN_SIZE, BUSH_W, BUSH_H, FRUIT_W, FRUIT_H, WALK_ENTRY_PALETTE, WALK_ENTRY_PAWN, WALK_ENTRY_BUSH, WALK_ENTRY_BUSH_MIRROR,
  WALK_ENTRY_FRUIT, WALK_ENTRIES,
} from '../data/walk.mjs';
import { PACK_WALK } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// The pictures of the pack's entries from `first`, `n` of them, each w x h, or null when one is not.
function pictures_of(pack, first, count, width, height) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const pic = pack_pic_of(pack, first + i, width, height);
    if (pic === null) return null;
    list.push(pic.pixels);
  }
  return list;
}

// bytes: the file. Returns { err, art }: art.palette is 256 x (red, green, blue) bytes; art.pawn is PAWN_FRAMES pictures of PAWN_SIZE x
// PAWN_SIZE palette numbers; art.bush_full, bush_bare, bush_full_m, bush_bare_m are BUSH_W x BUSH_H; art.bush_mirror[n] is 1 where the bush
// of id b<n> stands mirrored; art.fruit is FRUIT_W x FRUIT_H.
export function walkart_load(bytes) {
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
  for (let i = 0; i < 768; i++) palette[i] = (colours[Math.floor(i / 3)] >>> (16 - 8 * (i % 3))) & 255;   // red, green, blue of each
  // The wild creatures' pictures come from the creature pack (main-load.mjs puts them in the last six).
  out.art = {
    palette, pawn, bush_full: bush[0], bush_bare: bush[1], bush_full_m: bush[2], bush_bare_m: bush[3], bush_mirror: mirror,
    fruit: fruit.pixels, creature_rows: null, creature_frames: null, creature_minis: null, creature_curl: null,
    creature_saddled: null, creature_saddled_curl: null, creature_beats: null, creature_eat: null,
    creature_untuva_eat: null, creature_untuva_curl: null, creature_azkon_curl: null, creature_tuikis_eat: null, creature_tuikis_curl: null,
    creature_tuikis_drink: null, creature_azkon_eat: null, creature_rupar_eat: null, creature_rupar_curl: null,
    creature_peplos_bob: null, creature_peplos_settled: null, creature_peplos_curl: null, creature_peplos_drink: null,
    creature_peplos_shadow: null,
    creature_alert: null, creature_shake: null, creature_flee: null, creature_tuikis_flee: null, creature_untuva_flinch: null,
    creature_azkon_planted: null, creature_rupar_ground: null, creature_ember_idle: null, creature_ember_curl: null, loika_top: 0,
    creature_rupar_dig: null, creature_rupar_slat: null, creature_tuikis_dig: null, creature_dusk: null, creature_night: null,
    creature_wickle_curl: null, creature_wickle_drink: null, creature_wickle_gaze: null,
    creature_tuliko_eat: null, creature_tuliko_hop: null, creature_tuliko_air: null, creature_tuliko_curl: null,
  };
  return out;
}
