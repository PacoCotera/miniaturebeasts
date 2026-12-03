// The reader of baked/pieces-art.json (parity/bake-pieces-art.mjs): the stones (small a, small b and the tall one: plain, charged and warm in two frames, and the warm still), their ground shadow, the dew cups, the strike
// marks with the glass shard, and the tuft, as palette numbers of baked/walk-art.json's palette. The bytes come in from the caller; a bad file comes back as an error code.
import {
  PIECES_ENTRY_SMALL, PIECES_ENTRY_SMALL_B, PIECES_ENTRY_TALL, PIECES_ENTRY_SHADOW, PIECES_ENTRY_CUP_FULL, PIECES_ENTRY_CUP_EMPTY,
  PIECES_ENTRY_MARK_READ, PIECES_ENTRY_MARK_UNREAD, PIECES_ENTRY_SHARD, PIECES_ENTRY_TUFT, PIECES_ENTRY_BLEND, PIECES_ENTRIES,
} from '../data/pieces.mjs';
import { PACK_PIECES } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

export const PIECESART_OK = 0;
export const PIECESART_ERR_FORMAT = 1;
export const PIECESART_ERR_SIZE = 2;

// A picture of the file as a record, or null when its numbers do not fill w x h.
function pic_load(rec) {
  if (!rec || !rec.pixels || rec.pixels.length !== rec.w * rec.h) return null;
  return { w: rec.w, h: rec.h, dx: rec.dx, dy: rec.dy, pixels: Uint8Array.from(rec.pixels) };
}

// The ground shadow: its pixels are a strength (1 or 2); `blend` is four tables of 256 (light day or night, strength 1 or 2): the number the ground colour becomes under that strength. Or null.
function shadow_load(rec) {
  const pic = pic_load(rec);
  const b = rec && rec.blend;
  if (!pic || !b || !b.day || !b.night || b.day.length !== 2 || b.night.length !== 2) return null;
  const tables = [];
  for (const t of [b.day[0], b.day[1], b.night[0], b.night[1]]) {
    if (t.length !== 256) return null;
    tables.push(Uint8Array.from(t));
  }
  pic.blend = tables;
  return pic;
}

// Two pictures of a pair, or null.
function pair_load(list) {
  if (!list || list.length !== 2) return null;
  const a = pic_load(list[0]);
  const b = pic_load(list[1]);
  return a && b ? [a, b] : null;
}

// One body of the small stone: plain, charged (a pair or none), warm (a pair), still.
function body_load(rec, charged) {
  if (!rec) return null;
  const plain = pic_load(rec.plain);
  const warm = pair_load(rec.warm);
  const still = rec.still ? pic_load(rec.still) : plain;
  const ch = charged ? pair_load(rec.charged) : null;
  if (!plain || !warm || !still || (charged && !ch)) return null;
  return { plain: plain, charged: ch, warm: warm, still: still };
}

// rec: the parsed JSON. Returns { err, art }. art.small and art.small_b are bodies (small_b has no charged: it shows the small a's), art.tall is one with no still; art.shadow (with its blend tables),
// art.cup_full, art.cup_empty, art.mark_read, art.mark_unread (a pair), art.shard and art.tuft.
export function piecesart_load(rec) {
  const out = { err: PIECESART_OK, art: null };
  if (!rec || rec.format !== 1) { out.err = PIECESART_ERR_FORMAT; return out; }
  const art = props_load(rec);
  const st = rec.stones || {};
  art.small = body_load(st.small, true);
  art.small_b = body_load(st.small_b, false);
  art.tall = body_load(st.tall, true);
  art.shadow = shadow_load(rec.shadow);
  for (const k of Object.keys(art)) {
    if (art[k] === null || art[k] === undefined) { out.err = PIECESART_ERR_SIZE; return out; }
  }
  out.art = art;
  return out;
}

// The cups, the strike marks with the shard, and the tuft (a missing part is null).
function props_load(rec) {
  const cups = rec.cups || {};
  const marks = rec.marks || {};
  return { cup_full: pic_load(cups.full), cup_empty: pic_load(cups.empty), mark_read: pic_load(marks.read), mark_unread: pair_load(marks.unread), shard: pic_load(marks.shard), tuft: pic_load(rec.tuft) };
}

// The n pictures of the pack from entry `first`, as a list, or null when one is missing.
function pics_of(pack, first, n) {
  const list = [];
  for (let i = 0; i < n; i++) list.push(pack_pic_of(pack, first + i, 0, 0));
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

// The ground shadow with its four blend tables of 256.
function shadow_of(pack) {
  const pic = pack_pic_of(pack, PIECES_ENTRY_SHADOW, 0, 0);
  const blend = [];
  for (let i = 0; i < 4; i++) blend.push(pack_table_of(pack, PIECES_ENTRY_BLEND + i, 256));
  if (pic === null || blend.includes(null)) return null;
  pic.blend = blend;
  return pic;
}

// The same from the pack (baked/pack/pieces.pack): bytes is the file. Returns { err, art } as piecesart_load does.
export function piecesart_from_pack(bytes) {
  const out = { err: PACK_OK, art: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_PIECES, PIECES_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const art = {
    cup_full: pack_pic_of(pack, PIECES_ENTRY_CUP_FULL, 0, 0), cup_empty: pack_pic_of(pack, PIECES_ENTRY_CUP_EMPTY, 0, 0),
    mark_read: pack_pic_of(pack, PIECES_ENTRY_MARK_READ, 0, 0), mark_unread: pics_of(pack, PIECES_ENTRY_MARK_UNREAD, 2),
    shard: pack_pic_of(pack, PIECES_ENTRY_SHARD, 0, 0), tuft: pack_pic_of(pack, PIECES_ENTRY_TUFT, 0, 0),
    small: body_of(pack, PIECES_ENTRY_SMALL, true, true), small_b: body_of(pack, PIECES_ENTRY_SMALL_B, false, true),
    tall: body_of(pack, PIECES_ENTRY_TALL, true, false), shadow: shadow_of(pack),
  };
  if (Object.values(art).includes(null)) { out.err = PACK_ERR_PICTURE; return out; }
  out.art = art;
  return out;
}
