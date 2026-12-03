// The walking rule: one press of a direction. The state and the level in; the pawn moved or the refusal named, through state/, and events
// out. The order of the checks is the reference's patchStepRun: the place's edge (a rim line there first), a range line, a rim line, then
// what is on the tile (its kind, then a bush). What it reads is the baked grid: the tile kind of each tile (grid.tiles), the kinds that
// block (the reference's T_BLOCK) and the rim steps (grid.rimSteps, one bit a direction), and the bushes of the level. A step that lands
// lifts the veil round the explorer; a refusal says why in the message box.
import {
  DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, DIR_DX, DIR_DY, DIR_COUNT, WHY_OPEN, WHY_EDGE, WHY_RIM, WHY_BLOCKED,
  T_WATER, T_ROCK, T_TRUNK, T_DEEP, T_WADE, T_SCREE, T_BANK, PRESS_STONE, PRESS_TREE,
} from '../data/walk.mjs';
import {
  ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, EV_MOVED, EV_REFUSED, MSG_BLOCK_WATER, MSG_BLOCK_TREE, MSG_BLOCK_STONE, MSG_BLOCK_ROCK,
  MSG_BLOCK_THING, MSG_BLOCK_VEILED, MSG_BLOCK_LOIKA, MSG_BLOCK_SLAB, MSG_BLOCK_POD, MSG_BLOCK_WADE, MSG_BLOCK_SCREE, MSG_BLOCK_BANK,
} from '../data/codes.mjs';
import {
  game_step_to, game_set_facing, game_set_why, game_count_press, game_events_clear, game_emit, game_msg_clear, game_set_msg,
} from '../state/game.mjs';
import { COST_STEP } from '../data/day.mjs';
import { level_feat_at, level_walks, level_kind } from '../state/level.mjs';
import { day_spend } from './day.mjs';
import { stand_loika_out } from './stand.mjs';
import { seen_walk_lift, seen_check_walked, seen_is_seen } from './seen.mjs';
import { front_new, front_at, front_stops, FRONT_SLAB, FRONT_POD, FRONT_FRUIT, FRONT_STONE } from './front.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';

const front = front_new();

// Why a step from (x, y) toward dir does not happen, or WHY_OPEN. A pure read of the level.
// No range line is read here: a step past the Probe's reach is answered by the map rules (rules/map.mjs, rules/expedition.mjs).
export function walk_check(lv, x, y, dir) {
  const grid = lv.grid;
  const tx = x + DIR_DX[dir];
  const ty = y + DIR_DY[dir];
  const rim = (grid.rimSteps[y * grid.w + x] >> dir) & 1;
  if (tx < 0 || ty < 0 || tx >= grid.w || ty >= grid.h) return rim ? WHY_RIM : WHY_EDGE;
  if (rim) return WHY_RIM;
  if (!level_walks(lv, ty * grid.w + tx)) return WHY_BLOCKED;
  if (level_feat_at(lv, tx, ty) >= 0) return WHY_BLOCKED;
  return WHY_OPEN;
}

// The words for a refused step onto (tx, ty), the reference's patchStepRun and blockWords: a thing under the veil is not named; a bush is
// "In the way"; a tile by its kind.
function block_message(g, lv, tx, ty) {
  if (stand_loika_out(g, tx, ty)) return MSG_BLOCK_LOIKA;   // a wild Loika there, seen or not
  const grid = lv.grid;
  const i = ty * grid.w + tx;
  front_at(g, lv, tx, ty, front);
  if (front_stops(front.kind)) {
    if (!seen_is_seen(g, lv, tx, ty)) return MSG_BLOCK_VEILED;
    if (front.kind === FRONT_SLAB) return MSG_BLOCK_SLAB;
    return front.kind === FRONT_POD ? MSG_BLOCK_POD : MSG_BLOCK_THING;
  }
  // the reference's blockWords for a stone feat
  if (front.kind === FRONT_STONE) return seen_is_seen(g, lv, tx, ty) ? MSG_BLOCK_STONE : MSG_BLOCK_VEILED;
  const kind = level_kind(lv, i);
  if (kind === T_WATER || kind === T_DEEP) return MSG_BLOCK_WATER;
  if (kind === T_WADE) return MSG_BLOCK_WADE;
  if (kind === T_SCREE) return MSG_BLOCK_SCREE;
  if (kind === T_BANK) return MSG_BLOCK_BANK;
  if (kind === T_TRUNK || grid.press[i] === PRESS_TREE) return MSG_BLOCK_TREE;
  if (kind === T_ROCK && grid.press[i] === PRESS_STONE && !grid.steep[i]) return MSG_BLOCK_STONE;
  return MSG_BLOCK_ROCK;
}

// The explorer arrives in the place: the veil lifts round him as it does after a step.
export function walk_arrive(g, lv) {
  seen_walk_lift(g, lv, g.x, g.y);
  seen_check_walked(g, lv);
}

// The direction a press of an arrow action walks, or -1 for any other action.
export function walk_dir_of(action) {
  if (action === ACT_UP) return DIR_UP;
  if (action === ACT_DOWN) return DIR_DOWN;
  if (action === ACT_LEFT) return DIR_LEFT;
  if (action === ACT_RIGHT) return DIR_RIGHT;
  return -1;
}

// One press. The pawn turns to the direction either way.
export function walk_press(g, lv, dir) {
  if (dir < 0 || dir >= DIR_COUNT) return;
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_facing(g, dir);
  let why = walk_check(lv, g.x, g.y, dir);
  // a wild Loika stops the step as any set piece does
  if (why === WHY_OPEN && stand_loika_out(g, g.x + DIR_DX[dir], g.y + DIR_DY[dir])) why = WHY_BLOCKED;
  if (why === WHY_OPEN) {   // what lies or stands on the tile and is not baked in the level: a pushed slab, a pod, what a slab left
    front_at(g, lv, g.x + DIR_DX[dir], g.y + DIR_DY[dir], front);
    // a stone stops the step, charged or not (the reference steps over cups and marks only); a fruit is stepped over, except in
    // a cave (stepsOver)
    if (front.kind === FRONT_STONE || (front_stops(front.kind) && !(front.kind === FRONT_FRUIT && lv.ground !== GROUND_CAVE)))
      why = WHY_BLOCKED;
  }
  game_set_why(g, why);
  if (why === WHY_OPEN) {
    game_step_to(g, g.x + DIR_DX[dir], g.y + DIR_DY[dir]);
    walk_arrive(g, lv);
    game_emit(g, EV_MOVED, g.x, g.y);
    day_spend(g, lv, COST_STEP);
    return;
  }
  game_emit(g, EV_REFUSED, why, dir);
  if (why === WHY_BLOCKED) game_set_msg(g, block_message(g, lv, g.x + DIR_DX[dir], g.y + DIR_DY[dir]), 0, 0);
  else if (why === WHY_RIM) game_set_msg(g, MSG_BLOCK_ROCK, 0, 0);
}
