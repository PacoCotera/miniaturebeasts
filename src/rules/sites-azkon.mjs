// The Azkon's three places (data/round.mjs PLACE_AZ_FRUIT, PLACE_AZ_ROCK, PLACE_AZ_SHELTER), drawn as the Rupar's are from the realm's seed,
// her id and the place's own bushes, sites and shelter, so nothing is saved: a fruit bush (the caller gives its slot: rules/round.mjs
// round_bush draws it, as the Untuva's first stop), a rock outcrop of the place by her own draw, and a sheltered spot under rock (a tile of
// the shelter mask she can stand on) by her own draw. Each is written into `out` as a one-site list (out.x[0], out.y[0]). Where the place
// lacks one, the next stands in (the bush by the outcrop, the outcrop by the sheltered spot, that by the outcrop), at last a quiet site.
// sites_azkon_stand_in says which. Reads the level; writes only `out`.
import { SITE_OUTCROP } from '../data/creatures.mjs';
import { PLACE_AZ_FRUIT, PLACE_AZ_ROCK, PLACE_AZ_SHELTER, PLACE_DEN } from '../data/round.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { stones_site } from './sites.mjs';
import { stands } from './sites-rupar.mjs';

const STAND_INS = [[PLACE_AZ_FRUIT, PLACE_AZ_ROCK, PLACE_AZ_SHELTER], [PLACE_AZ_ROCK, PLACE_AZ_SHELTER], [PLACE_AZ_SHELTER, PLACE_AZ_ROCK]];

// The outcrop sites of the place: the `pick`th lands its tile in `out`; returns how many there are.
function rock_nth(level, pick, out) {
  const sites = level.cw.sites;
  let seen = 0;
  for (let site = 0; site < sites.count; site++) {
    if (sites.kind[site] !== SITE_OUTCROP) continue;
    if (seen++ === pick) { out.x[0] = sites.x[site]; out.y[0] = sites.y[site]; }
  }
  return seen;
}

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

// Her own place `which` by her draw into `out`; `bush` is the level's slot of her bush (-1 for none). 0 when the place has none.
function place_own(level, id, which, bush, out) {
  if (which === PLACE_AZ_FRUIT) {
    if (bush < 0) return 0;
    out.x[0] = level.feat_x[bush];
    out.y[0] = level.feat_y[bush];
    return 1;
  }
  const nth = which === PLACE_AZ_ROCK ? rock_nth : shelter_nth;
  const count = nth(level, -1, out);
  if (count === 0) return 0;
  nth(level, dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, which), count), out);
  return 1;
}

// The place of Azkon `id` that stands for `which` (PLACE_AZ_FRUIT .. PLACE_AZ_SHELTER) into `out`: her own, else the next that is
// there; returns that place's code (a PLACE_AZ_*), PLACE_DEN for a quiet site of the place, or -1 when the place has no site at all.
export function sites_azkon_place(level, id, which, bush, out) {
  for (const own of STAND_INS[which - PLACE_AZ_FRUIT]) if (place_own(level, id, own, bush, out) === 1) return own;
  const quiet = stones_site(level, id, PLACE_DEN, 1);
  if (quiet < 0) return -1;
  out.x[0] = level.cw.sites.x[quiet];
  out.y[0] = level.cw.sites.y[quiet];
  return PLACE_DEN;
}
