// The warm stones of a set-out (the reference's chooseWarm :1407 and ensureCharge :1692, index.html f901589): which stones of the places
// in reach the sun has warmed this turn, chosen once when the expedition sets out, and once more for each land he crosses into for the
// first time on the expedition (rules/stones.mjs stones_cross_in; the reference has one land). The reference chooses at the set-out only
// (and for a save from before its reach was aboard); the world turn does not choose again, it makes the turn after the expedition and the
// next set-out chooses anew. It reads the stones of every place of the reach from the baked record (state/stones.mjs, the far ones too) and
// what the held places keep of them (state/pieces.mjs), and writes only the warm lists of the places (piece_warm_add, piece_warm_clear)
// and a stone's warmed turn (piece_set_ws). A place he entered on the last expedition (game.place[].last_in, the reference's S.lastEntered)
// is no candidate.
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { WARM_MIN, WARM_MAX, WARM_NEAR_SHIFT, WARM_NEAREST } from '../data/stones.mjs';
import { game_place } from '../state/game.mjs';
import { far_ch } from '../state/far.mjs';
import { piece_warm_add, piece_warm_clear, piece_set_ws, stone_charge, stone_warm, stone_warm_listed } from '../state/pieces.mjs';
import { stones_fit_range, stones_first, stones_end } from '../state/stones.mjs';
import { dice_start, dice_int, dice_str, dice_bytes, dice_end, dice_draw_isi } from './dice.mjs';
import { joined_places } from './joined.mjs';

// What a set-out's choice leaves: the warm stones it keeps in their order (n of them: place cell[i], stone id[i], order key[i])
// and the stone the sun warmed (sun_cell -1 for none). The caller owns it.
export function warm_new() {
  return { count: 0, cell: new Int16Array(WARM_MAX), id: new Uint8Array(WARM_MAX), key: new Float64Array(WARM_MAX), sun_cell: -1,
    sun_id: 0, land: -1 };   // land: -1 at a set-out; at a crossing the slot of the land crossed into, which keys the draws
}

// The lands of a crossing share a seed and a turn, so its draws read the turn plus (the land's slot + 1) times this; a set-out adds none.
const LAND_TURN = 65536;

const NAME = new Uint8Array(16);      // the characters of a cell's key, then of a stone's id, for the draw

// The decimal digits of v into NAME from its start, with `lead` as the character before them (0 for none); returns the length used.
function name_put(lead, value) {
  let length = 0;
  if (lead !== 0) { NAME[length] = lead; length += 1; }
  let div = 1;
  while (div * 10 <= value) div *= 10;
  while (div > 0) {
    NAME[length] = 48 + (((value / div) | 0) % 10);
    length += 1;
    div = (div / 10) | 0;
  }
  return length;
}

// The reference's rnd(seed, 'warm', turn, key, id) as 32 bits (the draw before the division): key is the cell
// as text, id the stone's `k<number>`.
export function warm_draw(seed, turn, cell, id) {
  let hash = dice_int(dice_str(dice_int(dice_start(), seed), 'warm'), turn);
  hash = dice_bytes(hash, NAME, name_put(0, cell));
  hash = dice_bytes(hash, NAME, name_put(107, id));
  return dice_end(hash);
}

// The place in the held level's list of the stone with that number, or -1 (a place the game does not hold, or a
// fit that has not the stone).
export function held_slot(lv, id) {
  if (lv === null) return -1;
  for (let slot = 0; slot < lv.feat_n; slot++) if (lv.feat_kind[slot] === FEAT_STONE && lv.feat_id[slot] === id) return slot;
  return -1;
}

// What stone i of the record stands as in the place of `cell`, into out: its storm charge now (what a held place kept, else what it
// was made with) and whether it was drawn in the turn `out.turn` names.
function stone_stand(game, world, cell, i, out) {
  const lv = world.lv[cell];
  const slot = held_slot(lv, world.stones.id[i]);
  out.ch = world.stones.ch[i];
  out.drawn = 0;
  if (lv === null) {
    const kept = far_ch(game.far, cell, world.stones.id[i]);
    if (kept >= 0) out.ch = kept;
    return;
  }
  if (slot < 0) return;
  const piece = game_place(game, cell).piece;
  out.ch = stone_charge(lv, piece, slot);
  out.drawn = piece.wt[slot] === out.turn ? 1 : 0;
}

// Is stone i one that gives something now (the reference's stoneCharge above 0): a storm charge, or warm by the list
// or by the sun this turn.
function stone_gives(game, world, cell, i, stand) {
  stone_stand(game, world, cell, i, stand);
  if (stand.ch > 0) return 1;
  if (stand.drawn !== 0) return 0;
  const id = world.stones.id[i];
  const piece = game_place(game, cell).piece;
  const slot = held_slot(world.lv[cell], id);
  if (slot >= 0) return stone_warm(world.lv[cell], piece, { slot, id, cave: 0 }, stand.turn);
  return stone_warm_listed(piece, id);
}

// Does the cell take part: land of the reach (a place the game makes: it passes and is no water).
function cell_in_reach(realm, cell) {
  return cell >= 0 && cell < MAP_CELLS && realm.pass[cell] !== 0 && realm.water[cell] === 0 ? 1 : 0;
}

const CHARGED_FIT = { from: 0, to: 0 };
const CHARGED_STAND = { ch: 0, drawn: 0, turn: 0 };   // what a stone stands as (the turn is read only by the callers that ask warmth)

// Does a stone of the place of `cell` hold a storm charge (the reference's cellSigns, :1434): the place's stones of the fit in force, a
// held place's by what it kept, any other by the far-place record or what the stone was made with. A cell with no place has none. The
// place is laid for the walk from `start` with `range` (the expedition the game is on, unless the start map asks for another).
export function stones_charged(game, world, cell, start = game.start_cell, range = game.range) {
  if (cell_in_reach(world.realm, cell) === 0 || world.stones.has[cell] === 0) return 0;
  stones_fit_range(world, cell, start, range, CHARGED_FIT);
  for (let i = CHARGED_FIT.from; i < CHARGED_FIT.to; i++) {
    stone_stand(game, world, cell, i, CHARGED_STAND);
    if (CHARGED_STAND.ch > 0) return 1;
  }
  return 0;
}

// Is a stone of the place of `cell` warm and none charged (the hollow bolt of the map): a stone that gives something now, by the
// warm list or the sun this turn, and no stone of the place holds a storm charge. A cell with no place has none.
export function stones_warm(game, world, cell) {
  if (cell_in_reach(world.realm, cell) === 0 || world.stones.has[cell] === 0) return 0;
  stones_fit_range(world, cell, game.start_cell, game.range, CHARGED_FIT);
  let warm = 0;
  const stand = { ch: 0, drawn: 0, turn: game.trip.turn };
  for (let i = CHARGED_FIT.from; i < CHARGED_FIT.to; i++) {
    stone_stand(game, world, cell, i, stand);
    if (stand.ch > 0) return 0;
    warm |= stone_gives(game, world, cell, i, stand);
  }
  return warm;
}

// The most candidates the choice reads at once; a stone enters the top list in the order of its key, ties after the earlier.
function top_add(warm, limit, cell, id, key) {
  let at = warm.count;
  if (warm.count < limit) warm.count += 1;
  else if (key < warm.key[limit - 1]) at = limit - 1;
  else return;
  warm.cell[at] = cell;
  warm.id[at] = id;
  warm.key[at] = key;
  while (at > 0 && warm.key[at] < warm.key[at - 1]) {
    const swapped = warm.cell[at]; warm.cell[at] = warm.cell[at - 1]; warm.cell[at - 1] = swapped;
    const i = warm.id[at]; warm.id[at] = warm.id[at - 1]; warm.id[at - 1] = i;
    const k = warm.key[at]; warm.key[at] = warm.key[at - 1]; warm.key[at - 1] = k;
    at -= 1;
  }
}

function cell_dist(from_cell, to_cell) {
  return Math.abs((from_cell % MAP_W) - (to_cell % MAP_W)) + Math.abs(((from_cell / MAP_W) | 0) - ((to_cell / MAP_W) | 0));
}

// The reach a choice reads: the start (the flag's place), the range of the walk, and the cells the reach names (`cells`, `count` of them,
// land and water; the water is no candidate), and the world turn the choice is made for. A set-out's is the game's (warm_reach_of); the
// start map asks the same of any start, and of the turn after a night that will pass before the set-out.
export function warm_reach_new() {
  return { start: -1, range: 0, turn: 0, cells: null, count: 0 };
}

// The reach of the expedition the game is on.
export function warm_reach_of(game, reach) {
  reach.start = game.start_cell;
  reach.range = game.range;
  reach.turn = game.trip.turn;
  reach.cells = game.named;
  reach.count = game.named_n;
  return reach;
}

const REST = warm_new();   // the stones of the draw's own order, after the nearest place's
const PLACE = warm_new();   // the free stones of one place, the least keys of the draw first

// Does the place of `cell` hold a stone free for the choice (no storm charge, not drawn this turn)?
function place_free(game, world, reach, cell) {
  const fit = { from: 0, to: 0 };
  const stand = { ch: 0, drawn: 0, turn: reach.turn };
  stones_fit_range(world, cell, reach.start, reach.range, fit);
  for (let i = fit.from; i < fit.to; i++) {
    stone_stand(game, world, cell, i, stand);
    if (stand.ch <= 0 && stand.drawn === 0) return 1;
  }
  return 0;
}

// Is the place of `cell` one the nearest choice may light: land of the reach with stones, a walk from the flag leads to it, he did not
// enter it on the last expedition, a stone of it is free?
function fresh_place(game, world, reach, walk, cell) {
  if (!cell_in_reach(world.realm, cell) || world.stones.has[cell] === 0 || walk[cell] < 0) return 0;
  return game_place(game, cell).last_in === 0 && place_free(game, world, reach, cell) === 1 ? 1 : 0;
}

// The order of the places a walk from the flag reaches: the fewest places crossed (`walk`: joined_places), then the lower cell.
function walk_order(walk, cell) {
  return walk[cell] * MAP_CELLS + cell;
}

// The fresh place after the one of order `after` (walk_order) in the order of the walk, the nearest first; -1 when there is none.
function nearest_fresh(game, world, reach, walk, after) {
  let best = -1;
  for (let k = 0; k < reach.count; k++) {
    const cell = reach.cells[k];
    if (cell_in_reach(world.realm, cell) === 0 || walk_order(walk, cell) <= after) continue;
    if ((best < 0 || walk_order(walk, cell) < walk_order(walk, best)) && fresh_place(game, world, reach, walk, cell) === 1) best = cell;
  }
  return best;
}

// The least keys of the draw among the free stones of the place of `cell`, into PLACE, at most `limit` of them.
function place_keys(game, world, reach, cell, limit) {
  const fit = { from: 0, to: 0 };
  const stand = { ch: 0, drawn: 0, turn: reach.turn };
  const seed = world.realm.seed;
  PLACE.count = 0;
  stones_fit_range(world, cell, reach.start, reach.range, fit);
  for (let i = fit.from; i < fit.to; i++) {
    stone_stand(game, world, cell, i, stand);
    if (stand.ch > 0 || stand.drawn !== 0) continue;
    top_add(PLACE, limit, cell, world.stones.id[i], warm_draw(seed, reach.turn, cell, world.stones.id[i]));
  }
}

// WARM_NEAREST stones in the nearest fresh place, the first of the choice: the least keys of the draw among the free stones of the nearest
// place (nearest_fresh), and if it has fewer, the rest from the next nearest. A place no walk leads to from the flag is never one.
function near_choose(game, world, warm, reach) {
  const walk = joined_places(world, reach.start, reach.range);
  let cell = nearest_fresh(game, world, reach, walk, -1);
  while (cell >= 0 && warm.count < WARM_NEAREST) {
    place_keys(game, world, reach, cell, WARM_NEAREST - warm.count);
    for (let i = 0; i < PLACE.count; i++) top_append(warm, PLACE.cell[i], PLACE.id[i], PLACE.key[i]);
    cell = nearest_fresh(game, world, reach, walk, walk_order(walk, cell));
  }
}

// One stone after those the choice holds.
function top_append(warm, cell, id, key) {
  warm.cell[warm.count] = cell;
  warm.id[warm.count] = id;
  warm.key[warm.count] = key;
  warm.count += 1;
}

// The stones of the reach that are no candidate of the draw's order, the nearest place's apart (REST: the least `limit` keys): no storm
// charge, not drawn this turn, in no place he entered on the last expedition (the reference's awayFromLast, :1407).
function draw_choose(game, world, warm, reach, limit) {
  const stones = world.stones;
  const seed = world.realm.seed;
  const turn = reach.turn + (warm.land + 1) * LAND_TURN;
  const fit = { from: 0, to: 0 };
  const stand = { ch: 0, drawn: 0, turn: reach.turn };
  const near = warm.count;
  REST.count = 0;
  for (let k = 0; k < reach.count; k++) {
    const cell = reach.cells[k];
    if (!cell_in_reach(world.realm, cell) || stones.has[cell] === 0 || game_place(game, cell).last_in !== 0) continue;
    stones_fit_range(world, cell, reach.start, reach.range, fit);
    const away = cell_dist(cell, reach.start) * 2 ** WARM_NEAR_SHIFT;
    for (let i = fit.from; i < fit.to; i++) {
      stone_stand(game, world, cell, i, stand);
      if (stand.ch > 0 || stand.drawn !== 0 || taken_has(warm, near, cell, stones.id[i])) continue;
      top_add(REST, limit - near, cell, stones.id[i], warm_draw(seed, turn, cell, stones.id[i]) + away);
    }
  }
}

// The warm stones of a choice, left in `warm` (warm_new), none written: WARM_NEAREST of them in the nearest fresh place of a set-out
// (warm.land < 0), then, among the stones of the reach in the order of the draw plus WARM_NEAR times the cell's distance from the start,
// the first of the rest, WARM_MIN + hash(seed, 'warmN', turn) % (WARM_MAX - WARM_MIN + 1) in all. The order key is the draw plus the
// distance times 2^30 (a quarter of 2^32): the reference's float sum has no rounding in it, so the same order. A land crossed into has no
// flag in it to walk from: its choice is the draw's order alone. Returns how many were chosen.
export function warm_pick(game, world, warm, reach) {
  const turn = reach.turn + (warm.land + 1) * LAND_TURN;
  warm.count = 0;
  if (warm.land < 0) near_choose(game, world, warm, reach);
  draw_choose(game, world, warm, reach, WARM_MIN + (dice_draw_isi(world.realm.seed, 'warmN', turn) % (WARM_MAX - WARM_MIN + 1)));
  for (let i = 0; i < REST.count; i++) top_append(warm, REST.cell[i], REST.id[i], REST.key[i]);
  return warm.count;
}

// Is the stone one of the first `near` of the choice?
function taken_has(warm, near, cell, id) {
  for (let i = 0; i < near; i++) if (warm.cell[i] === cell && warm.id[i] === id) return 1;
  return 0;
}

// The choice into each place's warm list: every place's list is made empty, then the stones of `warm` put in.
function warm_write(game, warm) {
  for (let cell_index = 0; cell_index < MAP_CELLS; cell_index++) piece_warm_clear(game_place(game, cell_index).piece);
  for (let i = 0; i < warm.count; i++) piece_warm_add(game_place(game, warm.cell[i]).piece, warm.id[i]);
}

// The warm stones of the expedition the game is on (the reference's chooseWarm): picked and written into the places' lists.
export function warm_choose(game, world, warm) {
  warm_pick(game, world, warm, warm_reach_of(game, GAME_REACH));
  warm_write(game, warm);
  return warm.count;
}

const GAME_REACH = warm_reach_new();

// ---------------------------------------------------------------- the sun's one stone

// The doubled walk from stone (x, y) of the place of `cell` to the nearest way in: a place other than the start has the door of the side
// toward the start on each axis it differs on; the start's own has the place's bottom door. Doubled so the half tiles of the reference's
// `lay.w / 2` stay whole numbers.
function door_dist2(stones, cell, x, y, start) {
  const pw = stones.w[cell];
  const ph = stones.h[cell];
  const dx = Math.sign((cell % MAP_W) - (start % MAP_W));
  const dy = Math.sign(((cell / MAP_W) | 0) - ((start / MAP_W) | 0));
  let best = 1 << 20;
  const x2 = 2 * x;
  const y2 = 2 * y;
  if (cell === start) best = Math.abs(x2 - pw) + Math.abs(y2 - 2 * (ph - 3));
  if (dx !== 0) best = Math.min(best, Math.abs(x2 - 2 * (dx > 0 ? 0 : pw - 1)) + Math.abs(y2 - ph));
  if (dy !== 0) best = Math.min(best, Math.abs(x2 - pw) + Math.abs(y2 - 2 * (dy > 0 ? 0 : ph - 1)));
  return best;
}

// The reference's sort of the stones the sun may warm as one number, the least first: the far ones last, then the nearer cell,
// then the nearer door, then the lower cell (each part is under 4096).
function sun_key(far, distance, door, cell) {
  return ((far * 4096 + distance) * 4096 + door) * 4096 + cell;
}

// The sun warms stone `id` of the place of `cell`: a held place marks the stone warmed this turn, a far one lists it.
function sun_warms(game, world, cell, id) {
  const slot = held_slot(world.lv[cell], id);
  if (slot >= 0) piece_set_ws(game_place(game, cell).piece, slot, game.trip.turn);
  else piece_warm_add(game_place(game, cell).piece, id);
}

// Energy never stalls: with no stone of the reach giving anything (the choice in `warm` counts, so does a storm charge; with `lists` 1 a
// stone warm by its place's list or the sun this turn too), the sun warms the one nearest a way in (the reference's ensureCharge). Says
// which in warm.sun_cell and warm.sun_id (-1 for none); writes nothing.
export function warm_sun(game, world, warm, reach, lists) {
  const stones = world.stones;
  const pick = { have: warm.count, key: 0, cell: -1, id: 0, start: reach.start, turn: reach.turn, lists };
  const fit = { from: 0, to: 0 };
  for (let k = 0; k < reach.count; k++) {
    const cell = reach.cells[k];
    if (!cell_in_reach(world.realm, cell) || stones.has[cell] === 0) continue;
    stones_fit_range(world, cell, reach.start, reach.range, fit);
    sun_place(game, world, cell, fit, pick);
  }
  if (pick.have > 0) pick.cell = -1;
  warm.sun_cell = pick.cell;
  warm.sun_id = pick.id;
}

// The sun warms its stone, if the choice found one. Returns 1 when it warmed one, else 0.
export function warm_ensure(game, world, warm) {
  warm_sun(game, world, warm, warm_reach_of(game, GAME_REACH), 1);
  if (warm.sun_cell < 0) return 0;
  sun_warms(game, world, warm.sun_cell, warm.sun_id);
  return 1;
}

// The stones of one place of the reach (fit: its range of the stones): the ones that give are counted wherever they lie, and the nearest
// a way in is the sun's stone unless he entered the place on the last expedition (awayFromLast :1698) or the stone was drawn this turn.
// pick: { have, key, cell, id, start, turn, lists } (start: the flag's place; lists: 1 where the places' warm lists count as giving).
function sun_place(game, world, cell, fit, pick) {
  const stand = { ch: 0, drawn: 0, turn: pick.turn };
  const stones = world.stones;
  const distance = cell_dist(cell, pick.start);
  const away = game_place(game, cell).last_in === 0;
  for (let i = fit.from; i < fit.to; i++) {
    if (pick.lists === 1) pick.have += stone_gives(game, world, cell, i, stand);
    else { stone_stand(game, world, cell, i, stand); pick.have += stand.ch > 0 ? 1 : 0; }
    if (!away || stand.drawn !== 0) continue;
    const door = door_dist2(stones, cell, stones.x[i], stones.y[i], pick.start);
    const key = sun_key(door > 24 ? 1 : 0, distance, door, cell);
    if (pick.cell < 0 || key < pick.key) { pick.cell = cell; pick.id = stones.id[i]; pick.key = key; }
  }
}
