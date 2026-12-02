// The reader of baked/pieces-art.json (parity/bake-pieces-art.mjs): the stones (small a, small b and the tall one: plain, charged and warm in two frames, and the warm still), their ground shadow, the dew cups, the strike
// marks with the glass shard, and the tuft, as palette numbers of baked/walk-art.json's palette. The bytes come in from the caller; a bad file comes back as an error code.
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
