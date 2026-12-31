// What a place keeps of its stones, dew cups, strike marks and tufts: g.place[cell].piece, as the slab and the fruit are kept
// (state/hold.mjs, state/fruit.mjs). The per-piece fields are by the piece's place in the level's list (state/level.mjs), as `bare` is; a
// refit of the place carries them by kind and id (piece_old_keep, piece_old_put). A note names the setter rules call; the file's own copy,
// clear and load functions and the save's load (restore.mjs) assign too. Nothing outside state/ assigns to them. The reference's
// S.cells[key][id] holds them by id, where a field absent means "as made": here the absent value is the field's start value (-1 for a
// charge or a cup that is not kept, TURN_NONE for a turn).
import { FEAT_MAX } from '../data/walk.mjs';
import { PIECE_FRESH_MAX, PIECE_TUFT_MAX, WARM_PLACE_MAX, TURN_NONE, STRIKE_FADE } from '../data/pieces.mjs';
import { WARM_PULL } from '../data/stones.mjs';
import { fruit_set_next } from './fruit.mjs';

export function piece_new() {
  return {
    // writer: piece_set_ch. A stone's storm charge left, -1 while it is as made (the level's feat_ch).
    ch: new Int8Array(FEAT_MAX).fill(-1),
    wt: new Int16Array(FEAT_MAX).fill(TURN_NONE),       // writer: piece_set_wt. The turn the stone was drawn.
    ws: new Int16Array(FEAT_MAX).fill(TURN_NONE),       // writer: piece_set_ws. The turn the sun warmed it.
    wseen: new Int16Array(FEAT_MAX).fill(TURN_NONE),    // writer: piece_set_wseen. The turn its ring was seen.
    // writer: piece_set_full. A cup's fullness, -1 while it is as made (the level's feat_full).
    full: new Int8Array(FEAT_MAX).fill(-1),
    at: new Int16Array(FEAT_MAX).fill(TURN_NONE),       // writer: piece_set_at. The action the cup was emptied at.
    took: new Int8Array(FEAT_MAX),                     // writer: piece_set_took. What was taken of a strike mark's Data.
    read: new Int16Array(FEAT_MAX).fill(TURN_NONE),     // writer: piece_set_read. The turn a strike mark was read whole.
    // writer: piece_set_struck, piece_struck_clear. 1 for a stone a warned strike has charged
    // on this expedition (the reference's live[key].struck).
    struck: new Uint8Array(FEAT_MAX),
    // writer: piece_fresh_add, piece_fresh_load. The fresh strike marks the place has kept, in the order they came.
    fresh_n: 0,
    fresh_x: new Uint8Array(PIECE_FRESH_MAX),
    fresh_y: new Uint8Array(PIECE_FRESH_MAX),
    fresh_born: new Int16Array(PIECE_FRESH_MAX),        // the world turn the mark came
    // writer: piece_tuft_add, piece_tuft_remove, piece_tuft_load. The tufts lying in the place.
    tuft_n: 0,
    tuft_x: new Uint8Array(PIECE_TUFT_MAX),
    tuft_y: new Uint8Array(PIECE_TUFT_MAX),
    tuft_id: new Int16Array(PIECE_TUFT_MAX),            // from the fruit's next id (they share it)
    // writer: piece_warm_add, piece_warm_clear. The stones of this place warm this turn (the reference's ex.warm), by the stone's number.
    warm_n: 0,
    warm_id: new Int16Array(WARM_PLACE_MAX),
  };
}

export function piece_set_ch(pieces, slot, value) { pieces.ch[slot] = value; }
export function piece_set_wt(pieces, slot, value) { pieces.wt[slot] = value; }
export function piece_set_ws(pieces, slot, value) { pieces.ws[slot] = value; }
export function piece_set_wseen(pieces, slot, value) { pieces.wseen[slot] = value; }
export function piece_set_full(pieces, slot, value) { pieces.full[slot] = value; }
export function piece_set_at(pieces, slot, value) { pieces.at[slot] = value; }
export function piece_set_took(pieces, slot, value) { pieces.took[slot] = value; }
export function piece_set_read(pieces, slot, value) { pieces.read[slot] = value; }
export function piece_set_struck(pieces, slot, value) { pieces.struck[slot] = value; }

// A new expedition: no stone of the place has been struck.
export function piece_struck_clear(pieces) {
  pieces.struck.fill(0);
}

// A fresh strike mark comes to the place. Returns its place in the fresh list, or -1 when the place holds as many
// as the list does (nothing changes).
export function piece_fresh_add(pieces, x, y, born) {
  if (pieces.fresh_n >= PIECE_FRESH_MAX) return -1;
  pieces.fresh_x[pieces.fresh_n] = x;
  pieces.fresh_y[pieces.fresh_n] = y;
  pieces.fresh_born[pieces.fresh_n] = born;
  pieces.fresh_n += 1;
  return pieces.fresh_n - 1;
}

// The same, for a mark taken up from a save.
export function piece_fresh_load(pieces, x, y, born) {
  return piece_fresh_add(pieces, x, y, born);
}

// A tuft comes to lie on tile (x, y) with the place's next id (the fruit's: they share it). Returns 1, or 0 when the place holds
// as many as the list does.
export function piece_tuft_add(pieces, fruit, x, y) {
  if (pieces.tuft_n >= PIECE_TUFT_MAX) return 0;
  pieces.tuft_x[pieces.tuft_n] = x;
  pieces.tuft_y[pieces.tuft_n] = y;
  pieces.tuft_id[pieces.tuft_n] = fruit.next;
  pieces.tuft_n += 1;
  fruit_set_next(fruit, fruit.next + 1);
  return 1;
}

// The tuft at place `at` of the list leaves the ground; the ones after it move up, the vacated place is cleared.
export function piece_tuft_remove(pieces, at) {
  for (let i = at; i < pieces.tuft_n - 1; i++) {
    pieces.tuft_x[i] = pieces.tuft_x[i + 1];
    pieces.tuft_y[i] = pieces.tuft_y[i + 1];
    pieces.tuft_id[i] = pieces.tuft_id[i + 1];
  }
  pieces.tuft_n -= 1;
  pieces.tuft_x[pieces.tuft_n] = 0;
  pieces.tuft_y[pieces.tuft_n] = 0;
  pieces.tuft_id[pieces.tuft_n] = 0;
}

// A tuft taken up from a save keeps its own id; the place's next id is the fruit's (restore-fruit.mjs).
export function piece_tuft_load(pieces, x, y, id) {
  if (pieces.tuft_n >= PIECE_TUFT_MAX) return 0;
  pieces.tuft_x[pieces.tuft_n] = x;
  pieces.tuft_y[pieces.tuft_n] = y;
  pieces.tuft_id[pieces.tuft_n] = id;
  pieces.tuft_n += 1;
  return 1;
}

// A stone of the place is warm this turn. Returns 1, or 0 when the list is full.
export function piece_warm_add(pieces, id) {
  if (pieces.warm_n >= WARM_PLACE_MAX) return 0;
  pieces.warm_id[pieces.warm_n] = id;
  pieces.warm_n += 1;
  return 1;
}

export function piece_warm_clear(pieces) {
  pieces.warm_id.fill(0);
  pieces.warm_n = 0;
}

// The scratch copy of the old memory of the pieces, one slot a place in the old list: the place's pieces follow their kind and id when a
// refit changes the list (state/level.mjs level_fit_put).
const o_ch = new Int8Array(FEAT_MAX);
const o_wt = new Int16Array(FEAT_MAX);
const o_ws = new Int16Array(FEAT_MAX);
const o_wseen = new Int16Array(FEAT_MAX);
const o_full = new Int8Array(FEAT_MAX);
const o_at = new Int16Array(FEAT_MAX);
const o_took = new Int8Array(FEAT_MAX);
const o_read = new Int16Array(FEAT_MAX);
const o_struck = new Uint8Array(FEAT_MAX);

export function piece_old_keep(pieces) {
  o_ch.set(pieces.ch);
  o_wt.set(pieces.wt);
  o_ws.set(pieces.ws);
  o_wseen.set(pieces.wseen);
  o_full.set(pieces.full);
  o_at.set(pieces.at);
  o_took.set(pieces.took);
  o_read.set(pieces.read);
  o_struck.set(pieces.struck);
}

// Place s of the new list takes the memory of place `from` of the old list, or the start values when `from` is -1.
export function piece_old_put(pieces, slot, from) {
  pieces.ch[slot] = from >= 0 ? o_ch[from] : -1;
  pieces.wt[slot] = from >= 0 ? o_wt[from] : TURN_NONE;
  pieces.ws[slot] = from >= 0 ? o_ws[from] : TURN_NONE;
  pieces.wseen[slot] = from >= 0 ? o_wseen[from] : TURN_NONE;
  pieces.full[slot] = from >= 0 ? o_full[from] : -1;
  pieces.at[slot] = from >= 0 ? o_at[from] : TURN_NONE;
  pieces.took[slot] = from >= 0 ? o_took[from] : 0;
  pieces.read[slot] = from >= 0 ? o_read[from] : TURN_NONE;
  pieces.struck[slot] = from >= 0 ? o_struck[from] : 0;
}

// The storm charge a stone has left (the reference's stormCharge): what the place kept, else what it was made with.
// Place `s` of the level's list.
export function stone_charge(lv, pieces, slot) {
  return pieces.ch[slot] >= 0 ? pieces.ch[slot] : lv.feat_ch[slot];
}

// Is the cup full (the reference's cupFull): what the place kept, else what it was made as.
export function cup_full(lv, pieces, slot) {
  return pieces.full[slot] >= 0 ? pieces.full[slot] === 1 : lv.feat_full[slot] === 1;
}

// The world turn a strike mark came: a baked one is minus its age, a fresh one the turn the place kept (the reference's `born`).
export function mark_born(lv, pieces, slot) {
  return lv.feat_fresh[slot] > 0 ? pieces.fresh_born[lv.feat_fresh[slot] - 1] : -lv.feat_age[slot];
}

// Has the mark been read whole (the reference's strikeIsRead: `read` is not null)?
export function mark_read(pieces, slot) {
  return pieces.read[slot] !== TURN_NONE;
}

// Is the stone with number `id` among the stones warm this turn in the place (the reference's ex.warm)?
export function stone_warm_listed(pieces, id) {
  for (let i = 0; i < pieces.warm_n; i++) if (pieces.warm_id[i] === id) return 1;
  return 0;
}

// Has the mark faded (the reference's strikeFaded): STRIKE_FADE world turns after the strike, `turn` the world turn now.
export function mark_faded(lv, pieces, slot, turn) {
  return turn - mark_born(lv, pieces, slot) >= STRIKE_FADE ? 1 : 0;
}

// Is the stone warm this turn (the reference's stoneWarm): not in a cave, no storm charge, not drawn this turn, and warmed by the sun this
// turn or listed warm. `stone` is { slot, id, cave }: its place in the place's list, its number and 1 in a cave; `turn` the world turn now.
export function stone_warm(lv, pieces, stone, turn) {
  if (stone.cave || stone_charge(lv, pieces, stone.slot) > 0 || pieces.wt[stone.slot] === turn) return 0;
  return pieces.ws[stone.slot] === turn || stone_warm_listed(pieces, stone.id) ? 1 : 0;
}

// What a stone gives when drawn (the reference's stoneCharge): its storm charge, else WARM_PULL when it is warm, else 0.
// `stone` as in stone_warm.
export function stone_pull(lv, pieces, stone, turn) {
  const ch = stone_charge(lv, pieces, stone.slot);
  return ch > 0 ? ch : stone_warm(lv, pieces, stone, turn) * WARM_PULL;
}

// The tuft on tile (x, y) as its place in the place's list, or -1.
export function tuft_at(pieces, x, y) {
  for (let i = 0; i < pieces.tuft_n; i++) if (pieces.tuft_x[i] === x && pieces.tuft_y[i] === y) return i;
  return -1;
}
