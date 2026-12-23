// The Tuliko's three places (data/round.mjs PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK), drawn as the Rupar's are from the
// realm's seed, her id and the place's own bushes, trees and faces, so nothing is saved: her bush (a fruit bush of the place by her own
// draw; where there is none, leaves at a trunk: another tree than her own where the place has two), her edge (the lip of a drop she
// could hop down, FACE_ROWS rock rows high; where there is none, an open glade, the Rupar's sunning ground) and her trunk (a tree of the
// place, her bed). Where the place has no tree, a quiet site stands in. Each is written into `out` as a one-site list (out.x[0],
// out.y[0]). Reads the level; writes only `out`.
import { FEAT_BUSH } from '../data/walk.mjs';
import { FAM_TREES } from '../data/creatures.mjs';
import { PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK, PLACE_SUN, FACE_ROWS } from '../data/round.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { sites_quiet, sites_rupar_place, stands } from './sites-rupar.mjs';
import { stand_hidden } from './stand.mjs';

// Is tile (x, y) the first rock row of a drop: raised top over FACE_ROWS rows of rock, ground at the foot, lip and foot both stood on.
function lip_of_drop(level, x, y) {
  const { width, steep, raised, reach } = level.grid;
  const lip = (y - 1) * width + x, foot = (y + FACE_ROWS) * width + x;
  if (raised[lip] !== 1 || steep[lip] !== 0 || steep[foot] !== 0 || reach[lip] === 0 || reach[foot] === 0) return 0;
  if (steep[y * width + x] === 0 || steep[(y + 1) * width + x] === 0 || steep[(y + 2) * width + x] === 0) return 0;
  return stands(level, x, y - 1) === 1 && stands(level, x, y + FACE_ROWS) === 1 && stand_hidden(level, x, y - 1) === 0 ? 1 : 0;
}

// The lips of the place's drops, row by row: the `pick`th lands its tile in `out`; returns how many there are.
function lip_nth(level, pick, out) {
  let seen = 0;
  for (let y = 1; y + FACE_ROWS < level.grid.height; y++) {
    for (let x = 0; x < level.grid.width; x++) {
      if (lip_of_drop(level, x, y) === 0 || seen++ !== pick) continue;
      out.x[0] = x;
      out.y[0] = y - 1;
    }
  }
  return seen;
}

// The trees on the place's grid (its outer ring too: she stands on the tile inside): the `pick`th lands its tile in `out`; returns how
// many there are.
function tree_nth(level, pick, out) {
  const cw = level.cw, { width, height } = level.grid;
  let seen = 0;
  for (let prop = 0; prop < cw.prop_n; prop++) {
    const x = cw.prop_x[prop], y = cw.prop_y[prop];
    if (cw.prop_fam[prop] !== FAM_TREES || x < 0 || y < 0 || x >= width || y >= height || seen++ !== pick) continue;
    out.x[0] = x;
    out.y[0] = y;
  }
  return seen;
}

// The fruit bushes of the place: the `pick`th lands its tile in `out`; returns how many there are.
function bush_nth(level, pick, out) {
  let seen = 0;
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_BUSH || seen++ !== pick) continue;
    out.x[0] = level.feat_x[slot];
    out.y[0] = level.feat_y[slot];
  }
  return seen;
}

// Her own draw among the `count` of `nth` for `which`, `skip` places on, into `out`; 0 when there are none.
function drawn(level, id, which, nth, skip, out) {
  const count = nth(level, -1, out);
  if (count === 0) return 0;
  nth(level, (dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, which), count) + skip) % count, out);
  return 1;
}

// Is PLACE_AT, as drawn for `which`, a fruit bush (her bush where the place has one).
export function sites_tuliko_bush(level, id, out) {
  return drawn(level, id, PLACE_TULIKO_BUSH, bush_nth, 0, out);
}

// The place Tuliko `id` keeps for `which` (PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE or PLACE_TULIKO_TRUNK) into `out`; 0 when the place has
// no site at all, and then she has no day.
export function sites_tuliko_place(level, id, which, out) {
  if (which === PLACE_TULIKO_BUSH && sites_tuliko_bush(level, id, out) === 1) return 1;
  if (which === PLACE_TULIKO_EDGE) return drawn(level, id, which, lip_nth, 0, out) === 1 ? 1 : sites_rupar_place(level, id, PLACE_SUN, out);
  const leaves = which === PLACE_TULIKO_BUSH ? 1 : 0;   // no bush: the leaves of another trunk than her own
  if (drawn(level, id, PLACE_TULIKO_TRUNK, tree_nth, leaves, out) === 1) return 1;
  return sites_quiet(level, id, out);
}
