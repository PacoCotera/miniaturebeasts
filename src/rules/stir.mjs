// A place in his sight is alive while he walks: an idle wild creature that did not move may take one small step, at most one tile from the
// tile it keeps, about one action in three, never toward him while he walks and never into the range he would hear it in (the reference's
// stirStep, index.html f901589 :3404-3418). Not a habit, a tell or a beat; a wait leaves the creature as it was. A kind without a routine
// keeps the tile it stood on (STIR_KEPT); a Loika keeps her routine's tile (or her bolt's), counts her wariness in the range, and holds
// her tile once she has heard him or his stay counts. Writes only through state/ (game_cr_stir, game_cr_slide).
import { ST_IDLE, STIR_BELOW, STIR_OUTSIDE, STIR_KEPT, TILE_KEY, NO_VISITOR } from '../data/creatures.mjs';
import { GAIT_CREEP, GAIT_WALK, EASE_UP } from '../data/ease.mjs';
import { WINDOW_X, WINDOW_Y } from '../data/night.mjs';
import { game_here } from '../state/game.mjs';
import { sight_d2 } from '../state/night.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_sheltered } from '../state/level.mjs';
import { game_cr_stir, game_cr_slide } from '../state/creature-turn.mjs';
import { dice_draw_iiis, dice_pick_index } from './dice.mjs';
import { cheb } from './cheb.mjs';
import { ease_carry, ease_ear_new, ease_ear_of } from './ease.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { cr_can_stand, cr_manhattan } from './cr-step.mjs';
import { settle_begun } from './settle.mjs';
import { wild_curled } from './wild-curled.mjs';

// What the neighbours are judged by, made for each creature's step: the tile it keeps within one tile of, the range it would be heard in
// (a tile it may not step into) and 1 while he walks.
// The creature that hears his step: a kind without a routine counts no wary row for the stir (wary stays 0), a Loika counts hers.
const EAR = ease_ear_new();
const JUDGE = { anchor: 0, hear: 0, walking: 0, turned: 0 };
const OPT_X = new Int16Array(4);
const OPT_Y = new Int16Array(4);

function squared(ax, ay, bx, by) {
  return (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
}

// Is the tile in his sight: the sight's own radius (the night's and the fog's), not the window (the creature is in the window already).
function in_sight(game, x, y) {
  const limit = sight_d2(game, JUDGE.turned);
  return limit === 0 || squared(x, y, game.x, game.y) <= limit ? 1 : 0;
}

// Has the Loika i heard him: her ears are up or more, or his stay within 2 tiles has begun to count against her. Any other kind never has.
function heard_him(place, i) {
  return place.cr_ease[i] >= EASE_UP || place.cr_crowd[i] > 0 ? 1 : 0;
}

// May creature i take the small step at all: it is idle, no visitor is drawn to it, it is not settling, he did not wait, it is in his view
// and in his sight, and a Loika has not heard him.
function may_stir(game, i, world) {
  const place = game_here(game);
  if (world.waiting === 1 || place.cr_hide[i] !== 0 || place.cr_st[i] !== ST_IDLE || place.cr_visit_id[i] !== NO_VISITOR) return 0;
  if (settle_begun(game, i) === 1 || wild_curled(game, i) === 1) return 0;   // one drawn curled takes no step
  if (Math.abs(place.cr_x[i] - game.x) > WINDOW_X || Math.abs(place.cr_y[i] - game.y) > WINDOW_Y) return 0;
  if (in_sight(game, place.cr_x[i], place.cr_y[i]) === 0) return 0;
  return 1 - heard_him(place, i);
}

// The tile it keeps within one tile of: the one it kept, while it is still within one tile of it, else the tile it stands on now.
function anchor_of(game, i) {
  const place = game_here(game);
  const kept = place.cr_stir[i];
  if (kept >= 0 && cr_manhattan(kept % TILE_KEY, (kept / TILE_KEY) | 0, place.cr_x[i], place.cr_y[i]) <= 1) return kept;
  game_cr_stir(game, i, place.cr_y[i] * TILE_KEY + place.cr_x[i]);
  return place.cr_y[i] * TILE_KEY + place.cr_x[i];
}

// Is (x, y) a tile it may be on: in the place, within one tile of the anchor, one it can stand on that is not his, of
// the same shelter as its own.
function fits_place(game, level, i, x, y) {
  const place = game_here(game);
  if (!grid_holds(level.grid, x, y)) return 0;
  if (cr_manhattan(x, y, JUDGE.anchor % TILE_KEY, (JUDGE.anchor / TILE_KEY) | 0) > 1 || !cr_can_stand(game, level, i, x, y)) return 0;
  if (x === game.x && y === game.y) return 0;
  const width = level.grid.width;
  return level_sheltered(level, y * width + x) === level_sheltered(level, place.cr_y[i] * width + place.cr_x[i]) ? 1 : 0;
}

// Is (x, y) a tile that is right with him: in his sight and outside the hearing range; and while he walks no nearer to him by the larger
// difference, and no nearer at all by the same difference.
function fits_him(game, i, x, y) {
  const place = game_here(game);
  if (in_sight(game, x, y) === 0 || squared(x, y, game.x, game.y) <= JUDGE.hear * JUDGE.hear) return 0;
  if (JUDGE.walking === 0) return 1;
  const same_reach = cheb(x, y, game.x, game.y) === cheb(place.cr_x[i], place.cr_y[i], game.x, game.y);
  return same_reach && squared(x, y, game.x, game.y) >= squared(place.cr_x[i], place.cr_y[i], game.x, game.y) ? 1 : 0;
}

// The neighbours it may step to, up, down, left, right, into OPT_X and OPT_Y: how many.
function options(game, level, i) {
  const place = game_here(game);
  let count = 0;
  for (let k = 0; k < 4; k++) {
    const x = place.cr_x[i] + DIR_DX[k];
    const y = place.cr_y[i] + DIR_DY[k];
    if (fits_place(game, level, i, x, y) === 1 && fits_him(game, i, x, y) === 1) {
      OPT_X[count] = x;
      OPT_Y[count] = y;
      count += 1;
    }
  }
  return count;
}

// Creature i's small step after an action that did not move it. `world`: what the action was (rules/notice.mjs). `anchor`: the tile (as
// y * TILE_KEY + x) a Loika keeps within one tile of, her routine's or her bolt's; STIR_KEPT for a kind with no routine.
export function stir_step(game, level, i, world, anchor) {
  JUDGE.turned = world.turned;
  if (may_stir(game, i, world) === 0) return;
  const place = game_here(game);
  const gait = world.walking === 1 ? GAIT_WALK : GAIT_CREEP;
  ease_ear_of(EAR, place, i);
  if (anchor === STIR_KEPT) EAR.wary = 0;
  JUDGE.hear = ease_carry(EAR, game.x, game.y, gait) + STIR_OUTSIDE;
  if (squared(place.cr_x[i], place.cr_y[i], game.x, game.y) <= JUDGE.hear * JUDGE.hear) return;
  JUDGE.anchor = anchor === STIR_KEPT ? anchor_of(game, i) : anchor;
  if (cr_manhattan(JUDGE.anchor % TILE_KEY, (JUDGE.anchor / TILE_KEY) | 0, place.cr_x[i], place.cr_y[i]) > 1) return;
  JUDGE.walking = world.moved;
  if (dice_draw_iiis(level.cw.seed, place.cr_id[i], game.acts, 'stir') >= STIR_BELOW) return;
  const count = options(game, level, i);
  if (count === 0) return;
  const pick = dice_pick_index(dice_draw_iiis(level.cw.seed, place.cr_id[i], game.acts, 'stirdir'), count);
  game_cr_slide(game, i, OPT_X[pick], OPT_Y[pick], Math.sign(OPT_X[pick] - place.cr_x[i]));
}
