// The reader of the pieces art's pack (baked/pack/pieces.pack, made by tools/art-pack.mjs from assets/pieces/): the stones (small a,
// small b and the tall one: plain, charged and warm in two frames, and the warm still), their ground shadow, the dew cups, the strike
// marks with the glass shard, and the tuft, as palette numbers of the walk art's palette. The bytes come in from the caller; a bad file
// comes back as a code (store/pack.mjs).
import {
  PIECES_ENTRY_SMALL, PIECES_ENTRY_SMALL_B, PIECES_ENTRY_TALL, PIECES_ENTRY_SHADOW, PIECES_ENTRY_CUP_FULL, PIECES_ENTRY_CUP_EMPTY,
  PIECES_ENTRY_MARK_READ, PIECES_ENTRY_MARK_UNREAD, PIECES_ENTRY_SHARD, PIECES_ENTRY_TUFT, PIECES_ENTRY_CASSETTE,
  PIECES_ENTRY_CASSETTE_RARE, PIECES_ENTRY_BLEND,
  PIECES_ENTRY_PAWS, PIECES_ENTRY_DUG_WAY, PIECES_ENTRY_WAY_UP, PIECES_ENTRY_WAY_UP_NIGHT, PIECES_ENTRY_GRASS_CLUMP,
  PIECES_ENTRY_SLAB_SHADOW, PIECES_ENTRY_SHADOW_B, PIECES_ENTRY_REED_FRINGE, PIECES_ENTRIES,
} from '../data/pieces.mjs';
import { PACK_PIECES } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// The n pictures of the pack from entry `first`, as a list, or null when one is missing.
function pics_of(pack, first, count) {
  const list = [];
  for (let i = 0; i < count; i++) list.push(pack_pic_of(pack, first + i, 0, 0));
  return list.includes(null) ? null : list;
}

// A stone's body from the pictures laid in the pack from `first`: plain, then the charged pair when it has one, the warm pair, then the
// still (which a body with none shows as its plain one).
function body_of(pack, first, charged, has_still) {
  const pics = pics_of(pack, first, 1 + (charged ? 2 : 0) + 2 + (has_still ? 1 : 0));
  if (pics === null) return null;
  const at = charged ? 3 : 1;   // where the warm pair starts
  const body = { plain: pics[0], charged: charged ? [pics[1], pics[2]] : null, warm: [pics[at], pics[at + 1]], still: pics[0] };
  if (has_still) body.still = pics[at + 2];
  return body;
}

// The ground shadow: its pixels are a strength (1 or 2); `blend` is four tables of 256 (light day or night, strength 1 or 2): the number
// the ground colour becomes under that strength. Or null.
function shadow_of(pack, entry) {
  const pic = pack_pic_of(pack, entry, 0, 0);
  const blend = [];
  for (let i = 0; i < 4; i++) blend.push(pack_table_of(pack, PIECES_ENTRY_BLEND + i, 256));
  if (pic === null || blend.includes(null)) return null;
  pic.blend = blend;
  return pic;
}

// bytes: the file. Returns { err, art }. art.small and art.small_b are bodies { plain, charged, warm, still }, art.tall is one with no
// still; art.shadow, art.shadow_b (the two-rock stone's own) and art.slab_shadow (with their blend tables, the same two), art.cup_full,
// art.cup_empty, art.mark_read,
// art.mark_unread (a pair), art.shard, art.tuft, art.cassette, art.cassette_rare, art.paws (her prints: fresh, older, faint) and
// art.dug_way (the Rupar's dug way through a step face), art.way_up and art.way_up_night (an open way up in a wall) and art.grass_clump
// (over a Wickle who keeps still in tall grass) and art.reed_fringe (over him and her while she hides him).
export function piecesart_load(bytes) {
  const out = { err: PACK_OK, art: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_PIECES, PIECES_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const art = {
    cup_full: pack_pic_of(pack, PIECES_ENTRY_CUP_FULL, 0, 0), cup_empty: pack_pic_of(pack, PIECES_ENTRY_CUP_EMPTY, 0, 0),
    mark_read: pack_pic_of(pack, PIECES_ENTRY_MARK_READ, 0, 0), mark_unread: pics_of(pack, PIECES_ENTRY_MARK_UNREAD, 2),
    shard: pack_pic_of(pack, PIECES_ENTRY_SHARD, 0, 0), tuft: pack_pic_of(pack, PIECES_ENTRY_TUFT, 0, 0),
    cassette: pack_pic_of(pack, PIECES_ENTRY_CASSETTE, 0, 0), cassette_rare: pack_pic_of(pack, PIECES_ENTRY_CASSETTE_RARE, 0, 0),
    small: body_of(pack, PIECES_ENTRY_SMALL, true, true), small_b: body_of(pack, PIECES_ENTRY_SMALL_B, true, true),
    tall: body_of(pack, PIECES_ENTRY_TALL, true, false), shadow: shadow_of(pack, PIECES_ENTRY_SHADOW),
    shadow_b: shadow_of(pack, PIECES_ENTRY_SHADOW_B),
    slab_shadow: shadow_of(pack, PIECES_ENTRY_SLAB_SHADOW), paws: pics_of(pack, PIECES_ENTRY_PAWS, 3),
    dug_way: pack_pic_of(pack, PIECES_ENTRY_DUG_WAY, 0, 0), way_up: pack_pic_of(pack, PIECES_ENTRY_WAY_UP, 0, 0),
    way_up_night: pack_pic_of(pack, PIECES_ENTRY_WAY_UP_NIGHT, 0, 0), grass_clump: pack_pic_of(pack, PIECES_ENTRY_GRASS_CLUMP, 0, 0),
    reed_fringe: pack_pic_of(pack, PIECES_ENTRY_REED_FRINGE, 0, 0),
  };
  if (Object.values(art).includes(null)) { out.err = PACK_ERR_PICTURE; return out; }
  out.art = art;
  return out;
}
