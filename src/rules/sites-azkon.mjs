// The Azkon's three places (data/round.mjs PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER), drawn as the Rupar's are from the
// realm's seed, her id and the place's own bushes, sites and shelter, so nothing is saved: a fruit bush (the caller gives its slot:
// rules/round.mjs round_bush draws it, as the Untuva's first stop), a rock outcrop of the place by her own draw, and a sheltered spot
// under rock (a tile of the shelter mask she can stand on) by her own draw. Each is written into `out` as a one-site list (out.x[0],
// out.y[0]). Where the place lacks one, the next stands in (the bush by the outcrop, the outcrop by the sheltered spot, that by the
// outcrop), at last a quiet site; sites_azkon_place returns which place stood for it. A stand-in outcrop is the place's own by the place it
// stands in for: her morning rock, her day rock and her night rock are different outcrops wherever the place has two or three, the
// nearer ones to her day rock first, those she can stand on before the rest. Reads the level; writes only `out`.
import { PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER, PLACE_DEN } from '../data/round.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { stands, sites_quiet, sites_outcrop_nth } from './sites-rupar.mjs';
import { sites_rock } from './sites.mjs';

const FALL_BACK = [
  [PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER],
  [PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER],
  [PLACE_AZKON_SHELTER, PLACE_AZKON_ROCK],
];

// The tiles under rock she can stand on: the `pick`th lands in `out`; returns how many there are.
function shelter_nth(level, pick, out) {
  const grid = level.grid;
  let seen = 0;
  for (let at = 0; at < grid.width * grid.height; at++) {
    const x = at % grid.width;
    const y = (at / grid.width) | 0;
    if (grid.shelter[at] === 0 || stands(level, x, y) === 0) continue;
    if (seen++ === pick) { out.x[0] = x; out.y[0] = y; }
  }
  return seen;
}

const POOL = 3;            // she draws among the nearest this many other outcrops
const POOL_AT = new Int32Array(POOL);

// How far outcrop site `site` is from site `from` (a step away is cheaper when she can stand on its tile: those come first).
function rock_far(level, site, from) {
  const sites = level.cw.sites;
  const dist = Math.abs(sites.x[site] - sites.x[from]) + Math.abs(sites.y[site] - sites.y[from]);
  return (stands(level, sites.x[site], sites.y[site]) === 1 ? 0 : 1000) + dist;
}

// The `nth` outcrop site of the place (-1 for none); with nth -1 how many there are.
function rock_nth(level, nth) {
  const sites = level.cw.sites;
  let seen = 0;
  for (let site = 0; site < sites.count; site++) {
    if (sites_rock(sites.kind[site]) === 0) continue;
    if (seen++ === nth) return site;
  }
  return nth < 0 ? seen : -1;
}

// Is outcrop site `site` already in the pool, the day rock or the morning rock.
function rock_taken(site, count, day, morning) {
  for (let k = 0; k < count; k++) if (POOL_AT[k] === site) return 1;
  return site === day || site === morning ? 1 : 0;
}

// The nearest outcrop to `day` that is not taken yet, -1 for none.
function rock_nearest(level, count, day, morning) {
  let best = -1;
  for (let site = 0; site < level.cw.sites.count; site++) {
    if (sites_rock(level.cw.sites.kind[site]) === 0 || rock_taken(site, count, day, morning) === 1) continue;
    if (best < 0 || rock_far(level, site, day) < rock_far(level, best, day)) best = site;
  }
  return best;
}

// The outcrop site of the place that stands for `which` of Azkon `id`, -1 for none. Her day rock is her own draw among the outcrops. The
// morning rock (no bush) and the night rock (no shelter) are others: of the nearer ones to her day rock she draws one, and her night
// rock is not her morning rock where there are three outcrops or more.
function rock_site(level, id, which, bush) {
  const total = rock_nth(level, -1);
  if (total === 0) return -1;
  const day = rock_nth(level, dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, PLACE_AZKON_ROCK), total));
  if (which === PLACE_AZKON_ROCK || total < 2) return day;
  const morning = which === PLACE_AZKON_SHELTER && bush < 0 && total >= 3 ? rock_site(level, id, PLACE_AZKON_FRUIT, bush) : -1;
  let count = 0;
  while (count < POOL) {
    POOL_AT[count] = rock_nearest(level, count, day, morning);
    if (POOL_AT[count] < 0) break;
    count += 1;
  }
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
      const site = rock_site(level, id, which, bush);
      if (site < 0) continue;
      out.x[0] = level.cw.sites.x[site];
      out.y[0] = level.cw.sites.y[site];
      return own;
    }
    if (place_own(level, id, own, bush, out) === 1) return own;
  }
  return sites_quiet(level, id, out) === 1 ? PLACE_DEN : -1;
}
