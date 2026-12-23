// The Azkon's three places (data/round.mjs PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER), drawn as the Rupar's are from the
// realm's seed, her id and the place's own bushes, sites and shelter, so nothing is saved: a fruit bush (the caller gives its slot:
// rules/round.mjs round_bush draws it, as the Untuva's first stop), a rock outcrop of the place by her own draw, and a sheltered spot
// under rock (a tile of the shelter mask she can stand on) by her own draw. Each is written into `out` as a one-site list (out.x[0],
// out.y[0]). Where the place lacks one, the next stands in (the bush by the outcrop, the outcrop by the sheltered spot, that by the
// outcrop), at last a quiet site; sites_azkon_place returns which place stood for it. A stand-in outcrop is the place's own by the place it
// stands in for: her morning rock, her day rock and her night rock are different outcrops wherever the place has two or three, the
// nearer ones to her day rock first. Reads the level; writes only `out`.
import { PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER, PLACE_DEN } from '../data/round.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { stands, sites_quiet, sites_outcrop_nth, sites_walk_field } from './sites-rupar.mjs';

const FALL_BACK = [
  [PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER],
  [PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER],
  [PLACE_AZKON_SHELTER, PLACE_AZKON_ROCK],
];

// Is the tile `at` under rock, one she can stand on, and reached by the walk field `walk` (not -1)?
function shelter_ok(level, walk, at) {
  const width = level.grid.width;
  return walk[at] >= 0 && level.grid.shelter[at] !== 0 && stands(level, at % width, (at / width) | 0) === 1 ? 1 : 0;
}

// The tiles under rock she can stand on and walk to from the place's sites: the `pick`th lands in `out`; returns how many there are.
function shelter_nth(level, pick, out) {
  const walk = sites_walk_field(level);
  const grid = level.grid;
  let seen = 0;
  for (let at = 0; at < grid.width * grid.height; at++) {
    if (shelter_ok(level, walk, at) === 0) continue;
    if (seen++ === pick) { out.x[0] = at % grid.width; out.y[0] = (at / grid.width) | 0; }
  }
  return seen;
}

const POOL_AT = new Int32Array(3);   // the tiles (y * KEY + x) of the three nearest other outcrops she draws among
const KEY = 256;           // wider than a place: a tile is y * KEY + x
const ROCK_AT = { x: [0], y: [0] };

// The tile key of the `nth` outcrop of the place.
function rock_tile(level, nth) {
  sites_outcrop_nth(level, nth, ROCK_AT);
  return ROCK_AT.y[0] * KEY + ROCK_AT.x[0];
}

// How far outcrop tile `tile` is from tile `from`.
function rock_far(tile, from) {
  const x = tile % KEY;
  const y = (tile / KEY) | 0;
  return Math.abs(x - (from % KEY)) + Math.abs(y - ((from / KEY) | 0));
}

// The nearest outcrop tile to `day` that is not in the pool (the first `count` slots), her day rock or her morning rock; -1 for none.
function rock_nearest(level, total, count, day, morning) {
  let best = -1;
  let best_far = Infinity;
  for (let nth = 0; nth < total; nth++) {
    const tile = rock_tile(level, nth);
    let taken = tile === day || tile === morning ? 1 : 0;
    for (let k = 0; k < count; k++) taken += POOL_AT[k] === tile ? 1 : 0;
    const far = taken === 0 ? rock_far(tile, day) : Infinity;
    if (far < best_far) { best = tile; best_far = far; }
  }
  return best;
}

// The outcrop tile of the place that stands for `which` of Azkon `id`, -1 for none. Her day rock is her own draw among the outcrops. The
// morning rock (no bush) and the night rock (no shelter) are others: of the three nearer to her day rock she draws one, and her night
// rock is not her morning rock where there are three outcrops or more.
function rock_site(level, id, which, bush) {
  const total = sites_outcrop_nth(level, -1, ROCK_AT);
  if (total === 0) return -1;
  const day = rock_tile(level, dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, PLACE_AZKON_ROCK), total));
  if (which === PLACE_AZKON_ROCK || total < 2) return day;
  const morning = which === PLACE_AZKON_SHELTER && bush < 0 && total >= 3 ? rock_site(level, id, PLACE_AZKON_FRUIT, bush) : -1;
  POOL_AT[0] = rock_nearest(level, total, 0, day, morning);
  POOL_AT[1] = rock_nearest(level, total, 1, day, morning);
  POOL_AT[2] = rock_nearest(level, total, 2, day, morning);
  const count = (POOL_AT[0] >= 0 ? 1 : 0) + (POOL_AT[1] >= 0 ? 1 : 0) + (POOL_AT[2] >= 0 ? 1 : 0);
  return POOL_AT[dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, which), count)];
}

// Her own place `which` by her draw into `out`; `bush` is the level's slot of her bush (-1 for none). 0 when the place has none.
function place_own(level, id, which, bush, out) {
  if (which === PLACE_AZKON_FRUIT) {
    if (bush < 0) return 0;
    out.x[0] = level.feat_x[bush];
    out.y[0] = level.feat_y[bush];
    return 1;
  }
  const nth = which === PLACE_AZKON_ROCK ? sites_outcrop_nth : shelter_nth;
  const count = nth(level, -1, out);
  if (count === 0) return 0;
  nth(level, dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, which), count), out);
  return 1;
}

// The place of Azkon `id` that stands for `which` (PLACE_AZKON_FRUIT .. PLACE_AZKON_SHELTER) into `out`: her own, else the next that is
// there; returns that place's code (a PLACE_AZKON_*), PLACE_DEN for a quiet site of the place, or -1 when the place has no site at all.
export function sites_azkon_place(level, id, which, bush, out) {
  for (const own of FALL_BACK[which - PLACE_AZKON_FRUIT]) {
    if (own === PLACE_AZKON_ROCK && which !== own) {
      const tile = rock_site(level, id, which, bush);
      if (tile < 0) continue;
      out.x[0] = tile % KEY;
      out.y[0] = (tile / KEY) | 0;
      return own;
    }
    if (place_own(level, id, own, bush, out) === 1) return own;
  }
  return sites_quiet(level, id, out) === 1 ? PLACE_DEN : -1;
}
