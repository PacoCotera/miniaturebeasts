// What a place keeps of its stones, dew cups, strike marks and tufts: g.place[cell].piece, as the slab and the fruit are kept (state/hold.mjs, state/fruit.mjs). The per-piece fields are by the piece's place in the
// level's list (state/level.mjs), as `bare` is; a refit of the place carries them by kind and id (piece_old_keep, piece_old_put).
// A note names the setter rules call; the file's own copy, clear and load functions and the save's load (restore.mjs) assign too.
// Nothing outside state/ assigns to them. The reference's S.cells[key][id] holds them by id, where a field absent means "as made": here the
// absent value is the field's start value (-1 for a charge or a cup that is not kept, TURN_NONE for a turn).
import { FEAT_MAX } from '../data/walk.mjs';
import { PIECE_FRESH_MAX, PIECE_TUFT_MAX, WARM_PLACE_MAX, TURN_NONE, STRIKE_FADE } from '../data/pieces.mjs';
import { fruit_set_next } from './fruit.mjs';

export function piece_new() {
  return {
    ch: new Int8Array(FEAT_MAX).fill(-1),               // writer: piece_set_ch. A stone's storm charge left, -1 while it is as made (the level's feat_ch).
    wt: new Int16Array(FEAT_MAX).fill(TURN_NONE),       // writer: piece_set_wt. The turn the stone was drawn.
    ws: new Int16Array(FEAT_MAX).fill(TURN_NONE),       // writer: piece_set_ws. The turn the sun warmed it.
    wseen: new Int16Array(FEAT_MAX).fill(TURN_NONE),    // writer: piece_set_wseen. The turn its ring was seen.
    full: new Int8Array(FEAT_MAX).fill(-1),             // writer: piece_set_full. A cup's fullness, -1 while it is as made (the level's feat_full).
    at: new Int16Array(FEAT_MAX).fill(TURN_NONE),       // writer: piece_set_at. The action the cup was emptied at.
    took: new Int8Array(FEAT_MAX),                     // writer: piece_set_took. What was taken of a strike mark's Data.
    read: new Int16Array(FEAT_MAX).fill(TURN_NONE),     // writer: piece_set_read. The turn a strike mark was read whole.
    struck: new Uint8Array(FEAT_MAX),                   // writer: piece_set_struck, piece_struck_clear. 1 for a stone a warned strike has charged on this expedition (the reference's live[key].struck).
    fresh_n: 0,                                         // writer: piece_fresh_add, piece_fresh_load. The fresh strike marks the place has kept, in the order they came.
    fresh_x: new Uint8Array(PIECE_FRESH_MAX),
    fresh_y: new Uint8Array(PIECE_FRESH_MAX),
    fresh_born: new Int16Array(PIECE_FRESH_MAX),        // the world turn the mark came
    tuft_n: 0,                                          // writer: piece_tuft_add, piece_tuft_remove, piece_tuft_load. The tufts lying in the place.
    tuft_x: new Uint8Array(PIECE_TUFT_MAX),
    tuft_y: new Uint8Array(PIECE_TUFT_MAX),
    tuft_id: new Int16Array(PIECE_TUFT_MAX),            // from the fruit's next id (they share it)
    warm_n: 0,                                          // writer: piece_warm_add, piece_warm_clear. The stones of this place warm this turn (the reference's ex.warm), by the stone's number.
    warm_id: new Int16Array(WARM_PLACE_MAX),
  };
}

export function piece_set_ch(p, s, v) { p.ch[s] = v; }
export function piece_set_wt(p, s, v) { p.wt[s] = v; }
export function piece_set_ws(p, s, v) { p.ws[s] = v; }
export function piece_set_wseen(p, s, v) { p.wseen[s] = v; }
export function piece_set_full(p, s, v) { p.full[s] = v; }
export function piece_set_at(p, s, v) { p.at[s] = v; }
export function piece_set_took(p, s, v) { p.took[s] = v; }
export function piece_set_read(p, s, v) { p.read[s] = v; }
export function piece_set_struck(p, s, v) { p.struck[s] = v; }

// A new expedition: no stone of the place has been struck.
export function piece_struck_clear(p) {
  p.struck.fill(0);
}

// A fresh strike mark comes to the place. Returns its place in the fresh list, or -1 when the place holds as many as the list does (nothing changes).
export function piece_fresh_add(p, x, y, born) {
  if (p.fresh_n >= PIECE_FRESH_MAX) return -1;
  p.fresh_x[p.fresh_n] = x;
  p.fresh_y[p.fresh_n] = y;
  p.fresh_born[p.fresh_n] = born;
  p.fresh_n += 1;
  return p.fresh_n - 1;
}

// The same, for a mark taken up from a save.
export function piece_fresh_load(p, x, y, born) {
  return piece_fresh_add(p, x, y, born);
}

// A tuft comes to lie on tile (x, y) with the place's next id (the fruit's: they share it). Returns 1, or 0 when the place holds as many as the list does.
export function piece_tuft_add(p, f, x, y) {
  if (p.tuft_n >= PIECE_TUFT_MAX) return 0;
  p.tuft_x[p.tuft_n] = x;
  p.tuft_y[p.tuft_n] = y;
  p.tuft_id[p.tuft_n] = f.next;
  p.tuft_n += 1;
  fruit_set_next(f, f.next + 1);
  return 1;
}

// The tuft at place `at` of the list leaves the ground; the ones after it move up, the vacated place is cleared.
export function piece_tuft_remove(p, at) {
  for (let i = at; i < p.tuft_n - 1; i++) {
    p.tuft_x[i] = p.tuft_x[i + 1];
    p.tuft_y[i] = p.tuft_y[i + 1];
    p.tuft_id[i] = p.tuft_id[i + 1];
  }
  p.tuft_n -= 1;
  p.tuft_x[p.tuft_n] = 0;
  p.tuft_y[p.tuft_n] = 0;
  p.tuft_id[p.tuft_n] = 0;
}

// A tuft taken up from a save keeps its own id; the place's next id is the fruit's (restore-fruit.mjs).
export function piece_tuft_load(p, x, y, id) {
  if (p.tuft_n >= PIECE_TUFT_MAX) return 0;
  p.tuft_x[p.tuft_n] = x;
  p.tuft_y[p.tuft_n] = y;
  p.tuft_id[p.tuft_n] = id;
  p.tuft_n += 1;
  return 1;
}

// A stone of the place is warm this turn. Returns 1, or 0 when the list is full.
export function piece_warm_add(p, id) {
  if (p.warm_n >= WARM_PLACE_MAX) return 0;
  p.warm_id[p.warm_n] = id;
  p.warm_n += 1;
  return 1;
}

export function piece_warm_clear(p) {
  p.warm_id.fill(0);
  p.warm_n = 0;
}

// The scratch copy of the old memory of the pieces, one slot a place in the old list: the place's pieces follow their kind and id when a refit changes the list (state/level.mjs level_fit_put).
const o_ch = new Int8Array(FEAT_MAX);
const o_wt = new Int16Array(FEAT_MAX);
const o_ws = new Int16Array(FEAT_MAX);
const o_wseen = new Int16Array(FEAT_MAX);
const o_full = new Int8Array(FEAT_MAX);
const o_at = new Int16Array(FEAT_MAX);
const o_took = new Int8Array(FEAT_MAX);
const o_read = new Int16Array(FEAT_MAX);
const o_struck = new Uint8Array(FEAT_MAX);

export function piece_old_keep(p) {
  o_ch.set(p.ch);
  o_wt.set(p.wt);
  o_ws.set(p.ws);
  o_wseen.set(p.wseen);
  o_full.set(p.full);
  o_at.set(p.at);
  o_took.set(p.took);
  o_read.set(p.read);
  o_struck.set(p.struck);
}

// Place s of the new list takes the memory of place `from` of the old list, or the start values when `from` is -1.
export function piece_old_put(p, s, from) {
  p.ch[s] = from >= 0 ? o_ch[from] : -1;
  p.wt[s] = from >= 0 ? o_wt[from] : TURN_NONE;
  p.ws[s] = from >= 0 ? o_ws[from] : TURN_NONE;
  p.wseen[s] = from >= 0 ? o_wseen[from] : TURN_NONE;
  p.full[s] = from >= 0 ? o_full[from] : -1;
  p.at[s] = from >= 0 ? o_at[from] : TURN_NONE;
  p.took[s] = from >= 0 ? o_took[from] : 0;
  p.read[s] = from >= 0 ? o_read[from] : TURN_NONE;
  p.struck[s] = from >= 0 ? o_struck[from] : 0;
}

// The storm charge a stone has left (the reference's stormCharge): what the place kept, else what it was made with. Place `s` of the level's list.
export function stone_charge(lv, p, s) {
  return p.ch[s] >= 0 ? p.ch[s] : lv.feat_ch[s];
}

// Is the cup full (the reference's cupFull): what the place kept, else what it was made as.
export function cup_full(lv, p, s) {
  return p.full[s] >= 0 ? p.full[s] === 1 : lv.feat_full[s] === 1;
}

// The world turn a strike mark came: a baked one is minus its age, a fresh one the turn the place kept (the reference's `born`).
export function mark_born(lv, p, s) {
  return lv.feat_fresh[s] > 0 ? p.fresh_born[lv.feat_fresh[s] - 1] : -lv.feat_age[s];
}

// Has the mark been read whole (the reference's strikeIsRead: `read` is not null)?
export function mark_read(p, s) {
  return p.read[s] !== TURN_NONE;
}

// Is the stone with number `id` among the stones warm this turn in the place (the reference's ex.warm)?
export function stone_warm_listed(p, id) {
  for (let i = 0; i < p.warm_n; i++) if (p.warm_id[i] === id) return 1;
  return 0;
}

// Has the mark faded (the reference's strikeFaded): STRIKE_FADE world turns after the strike, `turn` the world turn now.
export function mark_faded(lv, p, s, turn) {
  return turn - mark_born(lv, p, s) >= STRIKE_FADE ? 1 : 0;
}

// Is the stone warm this turn (the reference's stoneWarm): not in a cave, no storm charge, not drawn this turn, and warmed by the sun this turn or listed warm. `id` is the stone's number, `turn` the world turn now.
export function stone_warm(lv, p, s, id, turn, cave) {
  if (cave || stone_charge(lv, p, s) > 0 || p.wt[s] === turn) return 0;
  return p.ws[s] === turn || stone_warm_listed(p, id) ? 1 : 0;
}

// What a stone gives when drawn (the reference's stoneCharge): its storm charge, else 1 when it is warm, else 0.
export function stone_pull(lv, p, s, id, turn, cave) {
  const ch = stone_charge(lv, p, s);
  return ch > 0 ? ch : stone_warm(lv, p, s, id, turn, cave);
}

// The tuft on tile (x, y) as its place in the place's list, or -1.
export function tuft_at(p, x, y) {
  for (let i = 0; i < p.tuft_n; i++) if (p.tuft_x[i] === x && p.tuft_y[i] === y) return i;
  return -1;
}
