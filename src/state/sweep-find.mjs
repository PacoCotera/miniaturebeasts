// Where the Probe's sweep says a thing lies in the place he stands in, while it is out of sight and not taken: a charged stone (the
// sweep's bolt) on a tile he has not seen, or a pod not found yet (its slow beat). The bottom line says its way ("charged stone north")
// and the map's card its side of the place ("a charged stone · north side"). Reads only: nothing is drawn and nothing changes.
import { SWEEP_BEAT, SWEEP_BOLT, SWEEP_WARM, SWEEP_READ } from '../data/map.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { MSG_NONE } from '../data/codes.mjs';
import { game_here, game_place } from './game.mjs';
import { WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW, WAY_CLOSE } from '../data/walk.mjs';

// A Call read the place: the map draws it one step lighter until he walks it (the next sweep keeps the bit).
export function game_sweep_mark_read(game, slot) {
  game_place(game, slot).signs |= SWEEP_READ;
}

// The sweep's arrival line of the place at `cell` is spent (-1: an arrival makes it due again).
export function game_set_sweep_told(game, cell) {
  game.sweep_told = cell;
}

// A press begins: an empty box showed the arrival line (if the place had one), so it is said.
export function sweep_arrival_spend(game) {
  if (game.msg_kind === MSG_NONE) game.sweep_told = game.cell;
}

export const SWEEP_NONE = 0;
export const SWEEP_STONE = 1;   // a charged stone out of sight
export const SWEEP_POD = 2;     // a pod not found yet
export const SWEEP_WARMTH = 3;  // a warm stone out of sight (a place with none charged)

// The tile of the nearest of each kind (x -1 for none); the caller owns it.
export function sweep_find_new() {
  return { stone_x: -1, stone_y: -1, stone_kind: SWEEP_NONE, pod_x: -1, pod_y: -1 };
}

// The larger of the two legs from him to a tile (a diagonal step is one tile, as the take list measures).
function far_of(game, x, y) {
  return Math.max(Math.abs(x - game.x), Math.abs(y - game.y));
}

// The stone's charge (the place's own once it kept one, else what it was made with; as state/pieces.mjs stone_charge) and whether the
// tile of a feature is seen (as rules/seen.mjs seen_is_seen: lifted, or a tile no Call could ever reach). Read here, not imported: the
// two modules are read by more files than the structure floor lets one more reader of.
function charge_of(lv, piece, slot) {
  return piece.ch[slot] >= 0 ? piece.ch[slot] : lv.feat_ch[slot];
}

function is_seen(here, lv, x, y) {
  return ((here.seen[y] >>> x) & 1) | (lv.veilable[y * lv.grid.width + x] ^ 1);
}

// Is the stone of the slot warm this turn (as state/pieces.mjs stone_warm, read here for the same reason as charge_of): no storm charge,
// not drawn this turn, and warmed by the sun this turn or listed warm. A cave has no sweep, so no cave test.
function warm_at(game, lv, piece, slot) {
  if (charge_of(lv, piece, slot) > 0 || piece.wt[slot] === game.trip.turn) return 0;
  if (piece.ws[slot] === game.trip.turn) return 1;
  for (let i = 0; i < piece.warm_n; i++) if (piece.warm_id[i] === lv.feat_id[slot]) return 1;
  return 0;
}

// The nearest stone the sweep read (charged, or warm when out.stone_kind says so) on a tile he has not seen, into out.stone_x, stone_y.
function stone_find(game, lv, here, out) {
  let best = -1;
  for (let slot = 0; slot < lv.feat_n; slot++) {
    if (lv.feat_kind[slot] !== FEAT_STONE) continue;
    const read = out.stone_kind === SWEEP_WARMTH ? warm_at(game, lv, here.piece, slot) : Number(charge_of(lv, here.piece, slot) > 0);
    if (read === 0) continue;
    if (is_seen(here, lv, lv.feat_x[slot], lv.feat_y[slot]) === 1) continue;
    const distance = far_of(game, lv.feat_x[slot], lv.feat_y[slot]);
    if (best >= 0 && distance >= best) continue;
    best = distance;
    out.stone_x = lv.feat_x[slot];
    out.stone_y = lv.feat_y[slot];
  }
}

// The nearest pod lying hidden, into out.pod_x and out.pod_y.
function pod_find(game, here, out) {
  let best = -1;
  for (let i = 0; i < here.pod.count; i++) {
    if (here.pod.hid[i] === 0) continue;
    const distance = far_of(game, here.pod.x[i], here.pod.y[i]);
    if (best >= 0 && distance >= best) continue;
    best = distance;
    out.pod_x = here.pod.x[i];
    out.pod_y = here.pod.y[i];
  }
}

// What the sweep read in his place (place.signs) and he cannot see: filled into out.
export function sweep_find(game, lv, out) {
  out.stone_x = -1; out.stone_y = -1; out.stone_kind = SWEEP_NONE; out.pod_x = -1; out.pod_y = -1;
  const here = game_here(game);
  if ((here.signs & SWEEP_BOLT) !== 0) { out.stone_kind = SWEEP_STONE; stone_find(game, lv, here, out); }
  else if ((here.signs & SWEEP_WARM) !== 0) { out.stone_kind = SWEEP_WARMTH; stone_find(game, lv, here, out); }
  if ((here.signs & SWEEP_BEAT) !== 0) pod_find(game, here, out);
  return out;
}

// The side of the place a tile lies in, the place cut in a 3 x 3 (a WAY_ code; WAY_CLOSE for the middle).
const SIDE_OF = [WAY_NW, WAY_N, WAY_NE, WAY_W, WAY_CLOSE, WAY_E, WAY_SW, WAY_S, WAY_SE];
export function sweep_side(lv, x, y) {
  const col = Math.floor((x * 3) / lv.grid.width);
  const row = Math.floor((y * 3) / lv.grid.height);
  return SIDE_OF[Math.min(row, 2) * 3 + Math.min(col, 2)];
}
