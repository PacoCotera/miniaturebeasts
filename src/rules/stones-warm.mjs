// The warm stones of a set-out (the reference's chooseWarm :1407 and ensureCharge :1692, index.html f901589): which stones of the places
// in reach the sun has warmed this turn, chosen once when the expedition sets out, and once more for each land he crosses into for the first
// time on the expedition (rules/stones.mjs stones_cross_in; the reference has one land). The reference chooses at the set-out only (and for a
// save from before its reach was aboard); the world turn does not choose again, it makes the turn after the expedition and the next
// set-out chooses anew. It reads the stones of every place of the reach from the baked record (state/stones.mjs, the far ones too) and
// what the held places keep of them (state/pieces.mjs), and writes only the warm lists of the places (piece_warm_add, piece_warm_clear)
// and a stone's warmed turn (piece_set_ws). A place he entered on the last expedition (game.place[].last_in, the reference's S.lastEntered)
// is no candidate.
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { WARM_MIN, WARM_MAX, WARM_NEAR_SHIFT } from '../data/stones.mjs';
import { game_place } from '../state/game.mjs';
import { far_ch } from '../state/far.mjs';
import { piece_warm_add, piece_warm_clear, piece_set_ws, stone_charge, stone_warm, stone_warm_listed } from '../state/pieces.mjs';
import { stones_fit_range, stones_first, stones_end } from '../state/stones.mjs';
import { dice_start, dice_int, dice_str, dice_bytes, dice_end, dice_draw_isi, dice_draw_isii } from './dice.mjs';

// What a set-out's choice leaves: the warm stones it keeps in their order (n of them: place cell[i], stone id[i], order key[i])
// and the stone the sun warmed (sun_cell -1 for none). The caller owns it.
export function warm_new() {
  return { count: 0, cell: new Int16Array(WARM_MAX), id: new Uint8Array(WARM_MAX), key: new Float64Array(WARM_MAX), sun_cell: -1,
    sun_id: 0, land: -1 };   // land: -1 at a set-out; the land's slot at a crossing (keys the draws)
}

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
export function warm_draw(seed, turn, cell, id, land = -1) {
  let hash = dice_int(dice_str(dice_int(dice_start(), seed), 'warm'), turn);
  if (land >= 0) hash = dice_int(hash, land);   // a crossing's choice: the land's slot keys it, for lands share a seed and a turn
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
// was made with) and whether it was drawn this turn.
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
  out.drawn = piece.wt[slot] === game.trip.turn ? 1 : 0;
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
  if (slot >= 0) return stone_warm(world.lv[cell], piece, { slot, id, cave: 0 }, game.trip.turn);
  return stone_warm_listed(piece, id);
}

// Does the cell take part: land of the reach (a place the game makes: it passes and is no water).
function cell_in_reach(realm, cell) {
  return cell >= 0 && cell < MAP_CELLS && realm.pass[cell] !== 0 && realm.water[cell] === 0 ? 1 : 0;
}

const CHARGED_FIT = { from: 0, to: 0 };
const CHARGED_STAND = { ch: 0, drawn: 0 };

// Does a stone of the place of `cell` hold a storm charge (the reference's cellSigns, :1434): the place's stones of the fit in force, a
// held place's by what it kept, any other by the far-place record or what the stone was made with. A cell with no place has none.
export function stones_charged(game, world, cell) {
  if (cell_in_reach(world.realm, cell) === 0 || world.stones.has[cell] === 0) return 0;
  stones_fit_range(game, world, cell, CHARGED_FIT);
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
  stones_fit_range(game, world, cell, CHARGED_FIT);
  let warm = 0;
  for (let i = CHARGED_FIT.from; i < CHARGED_FIT.to; i++) {
    stone_stand(game, world, cell, i, CHARGED_STAND);
    if (CHARGED_STAND.ch > 0) return 0;
    warm |= stone_gives(game, world, cell, i, CHARGED_STAND);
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

// How many stones the choice keeps: WARM_MIN up to WARM_MAX by the count's draw (a crossing's is keyed by the land as well).
function warm_limit(seed, turn, land) {
  const draw = land < 0 ? dice_draw_isi(seed, 'warmN', turn) : dice_draw_isii(seed, 'warmN', turn, land);
  return WARM_MIN + (draw % (WARM_MAX - WARM_MIN + 1));
}

// The warm stones into each place's list: among the stones of the reach (no storm charge, not drawn this turn) in the order of the draw
// plus WARM_NEAR times the cell's distance from the start, the first WARM_MIN + hash(seed, 'warmN', turn) % (WARM_MAX - WARM_MIN + 1). The
// order key is the draw plus the distance times 2^30 (a quarter of 2^32): the reference's float sum has no rounding in it, so the same
// order. The choice is left in `warm` (warm_new); returns how many were chosen.
export function warm_choose(game, world, warm) {
  const seed = world.realm.seed;
  const turn = game.trip.turn;
  const limit = warm_limit(seed, turn, warm.land);
  const stones = world.stones;
  const fit = { from: 0, to: 0 };
  const stand = { ch: 0, drawn: 0 };
  warm.count = 0;
  for (let k = 0; k < game.named_n; k++) {
    const cell = game.named[k];
    if (!cell_in_reach(world.realm, cell) || stones.has[cell] === 0) continue;
    if (game_place(game, cell).last_in !== 0) continue;   // never in a place he entered last expedition (:1407)
    stones_fit_range(game, world, cell, fit);
    const near = cell_dist(cell, game.start_cell) * 2 ** WARM_NEAR_SHIFT;
    for (let i = fit.from; i < fit.to; i++) {
      stone_stand(game, world, cell, i, stand);
      if (stand.ch > 0 || stand.drawn !== 0) continue;
      top_add(warm, limit, cell, stones.id[i], warm_draw(seed, turn, cell, stones.id[i], warm.land) + near);
    }
  }
  for (let cell_index = 0; cell_index < MAP_CELLS; cell_index++) piece_warm_clear(game_place(game, cell_index).piece);
  for (let i = 0; i < warm.count; i++) piece_warm_add(game_place(game, warm.cell[i]).piece, warm.id[i]);
  return warm.count;
}

// ---------------------------------------------------------------- the sun's one stone

// The doubled walk from stone (x, y) of the place of `cell` to the nearest way in: a place other than the start has the door of the side
// toward the start on each axis it differs on; the start's own has the place's bottom door. Doubled so the half tiles of the reference's
// `lay.w / 2` stay whole numbers.
function door_dist2(game, world, cell, x, y) {
  const stones = world.stones;
  const pw = stones.w[cell];
  const ph = stones.h[cell];
  const dx = Math.sign((cell % MAP_W) - (game.start_cell % MAP_W));
  const dy = Math.sign(((cell / MAP_W) | 0) - ((game.start_cell / MAP_W) | 0));
  let best = 1 << 20;
  const x2 = 2 * x;
  const y2 = 2 * y;
  if (cell === game.start_cell) best = Math.abs(x2 - pw) + Math.abs(y2 - 2 * (ph - 3));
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

// Energy never stalls: with no stone of the reach giving anything, the sun warms the one nearest a way in (the reference's
// ensureCharge), and says which in warm.sun_cell and warm.sun_id. Returns 1 when it warmed one, else 0.
export function warm_ensure(game, world, warm) {
  const stones = world.stones;
  const pick = { have: 0, key: 0, cell: -1, id: 0 };
  const fit = { from: 0, to: 0 };
  for (let k = 0; k < game.named_n; k++) {
    const cell = game.named[k];
    if (!cell_in_reach(world.realm, cell) || stones.has[cell] === 0) continue;
    stones_fit_range(game, world, cell, fit);
    sun_place(game, world, cell, fit, pick);
  }
  if (pick.have > 0) pick.cell = -1;
  warm.sun_cell = pick.cell;
  warm.sun_id = pick.id;
  if (pick.cell < 0) return 0;
  sun_warms(game, world, pick.cell, pick.id);
  return 1;
}

// The stones of one place of the reach (fit: its range of the stones): the ones that give are counted wherever they lie, and the nearest
// a way in is the sun's stone unless he entered the place on the last expedition (awayFromLast :1698). pick: { have, key, cell, id }.
function sun_place(game, world, cell, fit, pick) {
  const stand = { ch: 0, drawn: 0 };
  const stones = world.stones;
  const distance = cell_dist(cell, game.start_cell);
  const away = game_place(game, cell).last_in === 0;
  for (let i = fit.from; i < fit.to; i++) {
    pick.have += stone_gives(game, world, cell, i, stand);
    if (!away) continue;
    const door = door_dist2(game, world, cell, stones.x[i], stones.y[i]);
    const key = sun_key(door > 24 ? 1 : 0, distance, door, cell);
    if (pick.cell < 0 || key < pick.key) { pick.cell = cell; pick.id = stones.id[i]; pick.key = key; }
  }
}
