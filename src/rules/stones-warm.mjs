// The warm stones of a set-out (the reference's chooseWarm :1407 and ensureCharge :1692, index.html f901589): which stones of the places
// in reach the sun has warmed this turn, chosen once when the expedition sets out. The reference chooses at the set-out only (and for a
// save from before its reach was aboard); the world turn does not choose again, it makes the turn after the expedition and the next
// set-out chooses anew. It reads the stones of every place of the reach from the baked record (state/stones.mjs, the far ones too) and
// what the held places keep of them (state/pieces.mjs), and writes only the warm lists of the places (piece_warm_add, piece_warm_clear)
// and a stone's warmed turn (piece_set_ws). A place he entered on the last expedition (g.place[].last_in, the reference's S.lastEntered)
// is no candidate.
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { WARM_MIN, WARM_MAX, WARM_NEAR_SHIFT } from '../data/stones.mjs';
import { game_range, game_place } from '../state/game.mjs';
import { piece_warm_add, piece_warm_clear, piece_set_ws } from '../state/pieces.mjs';
import { stone_charge, stone_warm, stone_warm_listed } from '../state/read-pieces.mjs';
import { stones_fit_of, stones_first, stones_end } from '../state/stones.mjs';
import { dice_start, dice_int, dice_str, dice_bytes, dice_end, dice_draw_isi } from './dice.mjs';
import { fit_sides_of } from './fit.mjs';

// What a set-out's choice leaves: the warm stones it keeps in their order (n of them: place cell[i], stone id[i], order key[i])
// and the stone the sun warmed (sun_cell -1 for none). The caller owns it.
export function warm_new() {
  return { n: 0, cell: new Int16Array(WARM_MAX), id: new Uint8Array(WARM_MAX), key: new Float64Array(WARM_MAX), sun_cell: -1, sun_id: 0 };
}

const KIND = new Uint8Array(4);       // the kinds of the four sides of the cell asked about
const NAME = new Uint8Array(16);      // the characters of a cell's key, then of a stone's id, for the draw

// The decimal digits of v into NAME from its start, with `lead` as the character before them (0 for none); returns the length used.
function name_put(lead, v) {
  let n = 0;
  if (lead !== 0) { NAME[n] = lead; n += 1; }
  let div = 1;
  while (div * 10 <= v) div *= 10;
  while (div > 0) {
    NAME[n] = 48 + (((v / div) | 0) % 10);
    n += 1;
    div = (div / 10) | 0;
  }
  return n;
}

// The reference's rnd(seed, 'warm', turn, key, id) as 32 bits (the draw before the division): key is the cell as text, id
// the stone's `k<number>`.
export function warm_draw(seed, turn, cell, id) {
  let h = dice_int(dice_str(dice_int(dice_start(), seed), 'warm'), turn);
  h = dice_bytes(h, NAME, name_put(0, cell));
  h = dice_bytes(h, NAME, name_put(107, id));
  return dice_end(h);
}

// The place in the held level's list of the stone with that number, or -1 (a place the game does not hold, or a fit that has
// not the stone).
export function held_slot(lv, id) {
  if (lv === null) return -1;
  for (let s = 0; s < lv.feat_n; s++) if (lv.feat_kind[s] === FEAT_STONE && lv.feat_id[s] === id) return s;
  return -1;
}

// What stone i of the record stands as in the place of `cell`, into out: its storm charge now (what a held place kept, else what it
// was made with) and whether it was drawn this turn.
function stone_stand(g, w, cell, i, out) {
  const lv = w.lv[cell];
  const slot = held_slot(lv, w.stones.id[i]);
  out.ch = w.stones.ch[i];
  out.drawn = 0;
  if (slot < 0) return;
  const p = game_place(g, cell).piece;
  out.ch = stone_charge(lv, p, slot);
  out.drawn = p.wt[slot] === g.trip.turn ? 1 : 0;
}

// Is stone i one that gives something now (the reference's stoneCharge above 0): a storm charge, or warm by the list or by the
// sun this turn.
function stone_gives(g, w, cell, i, stand) {
  stone_stand(g, w, cell, i, stand);
  if (stand.ch > 0) return 1;
  if (stand.drawn !== 0) return 0;
  const id = w.stones.id[i];
  const p = game_place(g, cell).piece;
  const slot = held_slot(w.lv[cell], id);
  if (slot >= 0) return stone_warm(w.lv[cell], p, slot, id, g.trip.turn, 0);
  return stone_warm_listed(p, id);
}

// Does the cell take part: land of the reach (a place the game makes: it passes and is no water).
function cell_in_reach(realm, cell) {
  return cell >= 0 && cell < MAP_CELLS && realm.pass[cell] !== 0 && realm.water[cell] === 0 ? 1 : 0;
}

// Where the stones of the place of `cell` lie in the record's lists, as out.from and out.to (exclusive): those of the fit in force
// at a set-out from g.start_cell with the Probe's range.
export function stones_fit_range(g, w, cell, out) {
  const s = w.stones;
  for (let k = 0; k < 4; k++) KIND[k] = s.sides[cell * 4 + k];
  const fit = stones_fit_of(s, cell, fit_sides_of(w.realm, cell, KIND, g.start_cell, game_range(g)));
  out.from = stones_first(s, cell, fit);
  out.to = stones_end(s, cell, fit);
}

// The most candidates the choice reads at once; a stone enters the top list in the order of its key, ties after the earlier.
function top_add(warm, limit, cell, id, key) {
  let at = warm.n;
  if (warm.n < limit) warm.n += 1;
  else if (key < warm.key[limit - 1]) at = limit - 1;
  else return;
  warm.cell[at] = cell;
  warm.id[at] = id;
  warm.key[at] = key;
  while (at > 0 && warm.key[at] < warm.key[at - 1]) {
    const c = warm.cell[at]; warm.cell[at] = warm.cell[at - 1]; warm.cell[at - 1] = c;
    const i = warm.id[at]; warm.id[at] = warm.id[at - 1]; warm.id[at - 1] = i;
    const k = warm.key[at]; warm.key[at] = warm.key[at - 1]; warm.key[at - 1] = k;
    at -= 1;
  }
}

function cell_dist(a, b) {
  return Math.abs((a % MAP_W) - (b % MAP_W)) + Math.abs(((a / MAP_W) | 0) - ((b / MAP_W) | 0));
}

// The warm stones into each place's list: among the stones of the reach (no storm charge, not drawn this turn) in the order of the draw
// plus WARM_NEAR times the cell's distance from the start, the first WARM_MIN + hash(seed, 'warmN', turn) % (WARM_MAX - WARM_MIN + 1). The
// order key is the draw plus the distance times 2^30 (a quarter of 2^32): the reference's float sum has no rounding in it, so the same
// order. The choice is left in `warm` (warm_new); returns how many were chosen.
export function warm_choose(g, w, warm) {
  const seed = w.realm.seed;
  const turn = g.trip.turn;
  const limit = WARM_MIN + (dice_draw_isi(seed, 'warmN', turn) % (WARM_MAX - WARM_MIN + 1));
  const s = w.stones;
  const fit = { from: 0, to: 0 };
  const stand = { ch: 0, drawn: 0 };
  warm.n = 0;
  for (let k = 0; k < g.named_n; k++) {
    const cell = g.named[k];
    if (!cell_in_reach(w.realm, cell) || s.has[cell] === 0) continue;
    if (game_place(g, cell).last_in !== 0) continue;   // never in a place he entered last expedition (:1407)
    stones_fit_range(g, w, cell, fit);
    const near = cell_dist(cell, g.start_cell) * 2 ** WARM_NEAR_SHIFT;
    for (let i = fit.from; i < fit.to; i++) {
      stone_stand(g, w, cell, i, stand);
      if (stand.ch > 0 || stand.drawn !== 0) continue;
      top_add(warm, limit, cell, s.id[i], warm_draw(seed, turn, cell, s.id[i]) + near);
    }
  }
  for (let c = 0; c < MAP_CELLS; c++) piece_warm_clear(game_place(g, c).piece);
  for (let i = 0; i < warm.n; i++) piece_warm_add(game_place(g, warm.cell[i]).piece, warm.id[i]);
  return warm.n;
}

// ---------------------------------------------------------------- the sun's one stone

// The doubled walk from stone (x, y) of the place of `cell` to the nearest way in: a place other than the start has the door of the side
// toward the start on each axis it differs on; the start's own has the place's bottom door. Doubled so the half tiles of the reference's
// `lay.w / 2` stay whole numbers.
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

// The reference's sort of the stones the sun may warm as one number, the least first: the far ones last, then the nearer cell,
// then the nearer door, then the lower cell (each part is under 4096).
function sun_key(far, d, door, cell) {
  return ((far * 4096 + d) * 4096 + door) * 4096 + cell;
}

// The sun warms stone `id` of the place of `cell`: a held place marks the stone warmed this turn, a far one lists it.
function sun_warms(g, w, cell, id) {
  const slot = held_slot(w.lv[cell], id);
  if (slot >= 0) piece_set_ws(game_place(g, cell).piece, slot, g.trip.turn);
  else piece_warm_add(game_place(g, cell).piece, id);
}

// Energy never stalls: with no stone of the reach giving anything, the sun warms the one nearest a way in (the reference's
// ensureCharge), and says which in warm.sun_cell and warm.sun_id. Returns 1 when it warmed one, else 0.
export function warm_ensure(g, w, warm) {
  const s = w.stones;
  const pick = { have: 0, key: 0, cell: -1, id: 0 };
  const fit = { from: 0, to: 0 };
  const stand = { ch: 0, drawn: 0 };
  for (let k = 0; k < g.named_n; k++) {
    const cell = g.named[k];
    if (!cell_in_reach(w.realm, cell) || s.has[cell] === 0) continue;
    stones_fit_range(g, w, cell, fit);
    sun_place(g, w, cell, fit, stand, pick);
  }
  if (pick.have > 0) pick.cell = -1;
  warm.sun_cell = pick.cell;
  warm.sun_id = pick.id;
  if (pick.cell < 0) return 0;
  sun_warms(g, w, pick.cell, pick.id);
  return 1;
}

// The stones of one place of the reach (fit: its range of the stones): the ones that give are counted wherever they lie, and the nearest
// a way in is the sun's stone unless he entered the place on the last expedition (awayFromLast :1698). pick: { have, key, cell, id }.
function sun_place(g, w, cell, fit, stand, pick) {
  const s = w.stones;
  const d = cell_dist(cell, g.start_cell);
  const away = game_place(g, cell).last_in === 0;
  for (let i = fit.from; i < fit.to; i++) {
    pick.have += stone_gives(g, w, cell, i, stand);
    if (!away) continue;
    const door = door_dist2(g, w, cell, s.x[i], s.y[i]);
    const key = sun_key(door > 24 ? 1 : 0, d, door, cell);
    if (pick.cell < 0 || key < pick.key) { pick.cell = cell; pick.id = s.id[i]; pick.key = key; }
  }
}
