// The warm stones of a set-out (the reference's chooseWarm :1407 and ensureCharge :1692, index.html f901589): which stones of the places in reach the sun has warmed this turn, chosen once when the expedition sets
// out. The reference chooses at the set-out only (and for a save from before its reach was aboard); the world turn does not choose again, it makes the turn after the expedition and the next set-out chooses anew.
// It reads the stones of every place of the reach from the baked record (state/stones.mjs, the far ones too) and what the held places keep of them (state/pieces.mjs), and writes only the warm lists of the
// places (piece_warm_add, piece_warm_clear) and a stone's warmed turn (piece_set_ws). The reference's "not entered on the last expedition" is not read: the rewrite keeps no list of the places entered on the
// last expedition (g.place[].entered is for all of them), so every place of the reach is a candidate (see the report).
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { WARM_MIN, WARM_MAX, WARM_NEAR_SHIFT } from '../data/stones.mjs';
import { game_range, game_place } from '../state/game.mjs';
import { piece_warm_add, piece_warm_clear, piece_set_ws } from '../state/pieces.mjs';
import { stone_charge, stone_warm, stone_warm_listed } from '../state/read-pieces.mjs';
import { stones_fit_of, stones_first, stones_end } from '../state/stones.mjs';
import { dice_start, dice_int, dice_str, dice_bytes, dice_end, dice_draw_isi } from './dice.mjs';
import { fit_sides_of } from './fit.mjs';

// The candidates that count at most: the warm stones the choice keeps.
const TOP_CELL = new Int16Array(WARM_MAX);
const TOP_ID = new Uint8Array(WARM_MAX);
const TOP_KEY = new Float64Array(WARM_MAX);
let top_n = 0;

const KIND = new Uint8Array(4);       // the kinds of the four sides of the cell asked about
const NAME = new Uint8Array(16);      // the characters of a cell's key, then of a stone's id, for the draw

// What a stone stands as: its storm charge now (what the place kept, else what it was made with), and whether it was drawn this turn.
let st_ch = 0;
let st_drawn = 0;

// The decimal digits of v into NAME from `at`, with `lead` as the character before them (0 for none); returns the length used.
function name_put(at, lead, v) {
  let n = at;
  if (lead !== 0) { NAME[n] = lead; n += 1; }
  let div = 1;
  while (div * 10 <= v) div *= 10;
  while (div > 0) {
    NAME[n] = 48 + (((v / div) | 0) % 10);
    n += 1;
    div = (div / 10) | 0;
  }
  return n - at;
}

// The reference's rnd(seed, 'warm', turn, key, id) as 32 bits (the draw before the division): key is the cell as text, id the stone's `k<number>`.
export function warm_draw(seed, turn, cell, id) {
  let h = dice_int(dice_str(dice_int(dice_start(), seed), 'warm'), turn);
  h = dice_bytes(h, NAME, name_put(0, 0, cell));
  h = dice_bytes(h, NAME, name_put(0, 107, id));
  return dice_end(h);
}

// The place in the held level's list of the stone with that number, or -1 (a place the game does not hold, or a fit that has not the stone).
export function held_slot(lv, id) {
  if (lv === null) return -1;
  for (let s = 0; s < lv.feat_n; s++) if (lv.feat_kind[s] === FEAT_STONE && lv.feat_id[s] === id) return s;
  return -1;
}

// Fills st_ch and st_drawn for stone `id` of the place of `cell`, made with `made`: a held place keeps its own, a far one is as made.
function stone_stand(g, w, cell, id, made) {
  const lv = w.lv[cell];
  const slot = held_slot(lv, id);
  st_ch = made;
  st_drawn = 0;
  if (slot < 0) return;
  const p = game_place(g, cell).piece;
  st_ch = stone_charge(lv, p, slot);
  st_drawn = p.wt[slot] === g.trip.turn ? 1 : 0;
}

// Is the stone one that gives something now (the reference's stoneCharge above 0): a storm charge, or warm by the list or by the sun this turn.
function stone_gives(g, w, cell, id, made) {
  stone_stand(g, w, cell, id, made);
  if (st_ch > 0) return 1;
  if (st_drawn !== 0) return 0;
  const p = game_place(g, cell).piece;
  const slot = held_slot(w.lv[cell], id);
  if (slot >= 0) return stone_warm(w.lv[cell], p, slot, id, g.trip.turn, 0);
  return stone_warm_listed(p, id);
}

// Does the cell take part: land of the reach (a place the game makes: it passes and is no water).
function cell_in_reach(realm, cell) {
  return cell >= 0 && cell < MAP_CELLS && realm.pass[cell] !== 0 && realm.water[cell] === 0 ? 1 : 0;
}

// The fit of the place of `cell` in force at a set-out from g.start_cell with the Probe's range: the first and the end of its stones in the record's lists.
let fit_from = 0;
let fit_to = 0;
function fit_range(g, w, cell) {
  const s = w.stones;
  for (let k = 0; k < 4; k++) KIND[k] = s.sides[cell * 4 + k];
  const fit = stones_fit_of(s, cell, fit_sides_of(w.realm, cell, KIND, g.start_cell, game_range(g)));
  fit_from = stones_first(s, cell, fit);
  fit_to = stones_end(s, cell, fit);
}

// The same for the world turn: where the stones of the place of `cell` lie in the record's lists, as out.from and out.to (exclusive).
export function stones_fit_range(g, w, cell, out) {
  fit_range(g, w, cell);
  out.from = fit_from;
  out.to = fit_to;
}

// The most candidates the choice reads at once; a stone enters the top list in the order of its key, ties after the earlier.
function top_add(limit, cell, id, key) {
  let at = top_n;
  if (top_n < limit) top_n += 1;
  else if (key < TOP_KEY[limit - 1]) at = limit - 1;
  else return;
  TOP_CELL[at] = cell;
  TOP_ID[at] = id;
  TOP_KEY[at] = key;
  while (at > 0 && TOP_KEY[at] < TOP_KEY[at - 1]) {
    const c = TOP_CELL[at]; TOP_CELL[at] = TOP_CELL[at - 1]; TOP_CELL[at - 1] = c;
    const i = TOP_ID[at]; TOP_ID[at] = TOP_ID[at - 1]; TOP_ID[at - 1] = i;
    const k = TOP_KEY[at]; TOP_KEY[at] = TOP_KEY[at - 1]; TOP_KEY[at - 1] = k;
    at -= 1;
  }
}

function cell_dist(a, b) {
  return Math.abs((a % MAP_W) - (b % MAP_W)) + Math.abs(((a / MAP_W) | 0) - ((b / MAP_W) | 0));
}

// The warm stones into each place's list: among the stones of the reach (no storm charge, not drawn this turn) in the order of the draw plus WARM_NEAR times the cell's distance from the start, the first
// WARM_MIN + hash(seed, 'warmN', turn) % (WARM_MAX - WARM_MIN + 1). The order key is the draw plus the distance times 2^30 (a quarter of 2^32): the reference's float sum has no rounding in it, so
// the same order. Returns how many were chosen.
export function warm_choose(g, w) {
  const seed = w.realm.seed;
  const turn = g.trip.turn;
  const limit = WARM_MIN + (dice_draw_isi(seed, 'warmN', turn) % (WARM_MAX - WARM_MIN + 1));
  const s = w.stones;
  top_n = 0;
  for (let k = 0; k < g.named_n; k++) {
    const cell = g.named[k];
    if (!cell_in_reach(w.realm, cell) || s.has[cell] === 0) continue;
    fit_range(g, w, cell);
    const near = cell_dist(cell, g.start_cell) * 2 ** WARM_NEAR_SHIFT;
    for (let i = fit_from; i < fit_to; i++) {
      stone_stand(g, w, cell, s.id[i], s.ch[i]);
      if (st_ch > 0 || st_drawn !== 0) continue;
      top_add(limit, cell, s.id[i], warm_draw(seed, turn, cell, s.id[i]) + near);
    }
  }
  for (let c = 0; c < MAP_CELLS; c++) piece_warm_clear(game_place(g, c).piece);
  for (let i = 0; i < top_n; i++) piece_warm_add(game_place(g, TOP_CELL[i]).piece, TOP_ID[i]);
  return top_n;
}

// ---------------------------------------------------------------- the sun's one stone

// The doubled walk from stone (x, y) of the place of `cell` to the nearest way in: a place other than the start has the door of the side toward the start on each axis it differs on; the start's own has
// the place's bottom door. Doubled so the half tiles of the reference's `lay.w / 2` stay whole numbers.
function door_dist2(g, w, cell, x, y) {
  const s = w.stones;
  const pw = s.w[cell];
  const ph = s.h[cell];
  const dx = Math.sign((cell % MAP_W) - (g.start_cell % MAP_W));
  const dy = Math.sign(((cell / MAP_W) | 0) - ((g.start_cell / MAP_W) | 0));
  let best = 1 << 20;
  const x2 = 2 * x;
  const y2 = 2 * y;
  if (cell === g.start_cell) best = Math.abs(x2 - pw) + Math.abs(y2 - 2 * (ph - 3));
  if (dx !== 0) best = Math.min(best, Math.abs(x2 - 2 * (dx > 0 ? 0 : pw - 1)) + Math.abs(y2 - ph));
  if (dy !== 0) best = Math.min(best, Math.abs(x2 - pw) + Math.abs(y2 - 2 * (dy > 0 ? 0 : ph - 1)));
  return best;
}

// Is stone a before stone b in the reference's sort (the far ones last, then the nearer cell, then the nearer door, then the lower cell): a = [far, d, door, cell].
function sun_before(a_far, a_d, a_door, a_cell, b_far, b_d, b_door, b_cell) {
  if (a_far !== b_far) return a_far < b_far ? 1 : 0;
  if (a_d !== b_d) return a_d < b_d ? 1 : 0;
  if (a_door !== b_door) return a_door < b_door ? 1 : 0;
  return a_cell < b_cell ? 1 : 0;
}

let sun_cell = -1;
let sun_id = 0;

// Energy never stalls: with no stone of the reach giving anything, the sun warms the one nearest a way in (the reference's ensureCharge). Returns 1 when it warmed one, else 0.
export function warm_ensure(g, w) {
  const s = w.stones;
  let have = 0;
  let best_far = 0;
  let best_d = 0;
  let best_door = 0;
  sun_cell = -1;
  for (let k = 0; k < g.named_n; k++) {
    const cell = g.named[k];
    if (!cell_in_reach(w.realm, cell) || s.has[cell] === 0) continue;
    fit_range(g, w, cell);
    const d = cell_dist(cell, g.start_cell);
    for (let i = fit_from; i < fit_to; i++) {
      have += stone_gives(g, w, cell, s.id[i], s.ch[i]);
      const door = door_dist2(g, w, cell, s.x[i], s.y[i]);
      const far = door > 24 ? 1 : 0;
      if (sun_cell < 0 || sun_before(far, d, door, cell, best_far, best_d, best_door, sun_cell)) {
        sun_cell = cell; sun_id = s.id[i]; best_far = far; best_d = d; best_door = door;
      }
    }
  }
  if (have > 0) sun_cell = -1;
  if (sun_cell < 0) return 0;
  const lv = w.lv[sun_cell];
  const slot = held_slot(lv, sun_id);
  if (slot >= 0) piece_set_ws(game_place(g, sun_cell).piece, slot, g.trip.turn);
  else piece_warm_add(game_place(g, sun_cell).piece, sun_id);
  return 1;
}

// What the last choice was, in its order, for the parity check (parity/check-warm.mjs): the stone at place i of the chosen list, and the stone the sun warmed (cell -1 for none).
export function warm_top_cell(i) {
  return TOP_CELL[i];
}

export function warm_top_id(i) {
  return TOP_ID[i];
}

export function warm_sun_cell() {
  return sun_cell;
}

export function warm_sun_id() {
  return sun_id;
}
