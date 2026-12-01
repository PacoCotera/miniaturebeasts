// The walking rule: one press of a direction. The state and the walk grid in; the pawn moved or the refusal named, through state/, and events out.
// The order of the checks is the reference's patchStepRun: the place's edge (a rim line there first), a range line, a rim line, then the tile itself.
// What it reads is step 1a's baked grid: the tile kind of each tile (grid.tiles), the kinds that block (the reference's T_BLOCK) and the rim steps (grid.rimSteps, one bit a direction).
import {
  DIR_DX, DIR_DY, DIR_COUNT, WHY_OPEN, WHY_EDGE, WHY_RIM, WHY_BLOCKED, EV_MOVED, EV_REFUSED,
} from '../data/walk.mjs';
import {
  game_step_to, game_set_facing, game_set_why, game_count_press, game_events_clear, game_emit,
} from '../state/game.mjs';

// Why a step from (x, y) toward dir does not happen, or WHY_OPEN. A pure read of the grid.
// A range line (WHY_LINE) shuts the tiles past an opening the Probe does not reach: that is step 3's, and no place of step 1b has one.
export function walk_check(grid, blocked, x, y, dir) {
  const tx = x + DIR_DX[dir];
  const ty = y + DIR_DY[dir];
  const rim = (grid.rimSteps[y * grid.w + x] >> dir) & 1;
  if (tx < 0 || ty < 0 || tx >= grid.w || ty >= grid.h) return rim ? WHY_RIM : WHY_EDGE;
  if (rim) return WHY_RIM;
  if (blocked[grid.tiles[ty * grid.w + tx]]) return WHY_BLOCKED;
  return WHY_OPEN;
}

// One press. The pawn turns to the direction either way.
export function walk_press(g, grid, blocked, dir) {
  if (dir < 0 || dir >= DIR_COUNT) return;
  game_events_clear(g);
  game_count_press(g);
  game_set_facing(g, dir);
  const why = walk_check(grid, blocked, g.x, g.y, dir);
  game_set_why(g, why);
  if (why === WHY_OPEN) {
    game_step_to(g, g.x + DIR_DX[dir], g.y + DIR_DY[dir]);
    game_emit(g, EV_MOVED, g.x, g.y);
  } else {
    game_emit(g, EV_REFUSED, why, dir);
  }
}
